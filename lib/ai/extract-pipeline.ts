import "server-only";
import { and, eq, isNull, lt } from "drizzle-orm";
import pLimit from "p-limit";
import { db, documents } from "@/lib/db";
import type { Document } from "@/lib/db/schema";
import { processClaimedExtractDoc } from "./extract";

// Re-export para que los callers (actions.ts) importen todo el API de
// extracción desde un solo módulo, simétrico con lib/ocr/pipeline.
export { processClaimedExtractDoc } from "./extract";
export { extractFromDocument } from "./extract";

const EXTRACT_CONCURRENCY = 3;
const STALE_RUNNING_MS = 10 * 60 * 1000; // extract es más largo que OCR

export type ExtractRunSummary = {
  total: number;
  succeeded: number;
  failed: number;
  errors: { documentId: string; filename: string; message: string }[];
};

export type ClaimedExtractDoc = {
  id: string;
  originalFilename: string;
};

/**
 * Lista (readonly) de docs listos para extraer. No claima.
 *
 * Filtra `extractionJson IS NULL` simétricamente con `claimExtractDocs` —
 * si un doc tiene extracción previa, no lo mostramos como "listo" para
 * prevenir re-run que sobreescriba y rebille.
 */
export async function listReadyForExtraction(
  investigationId: string,
): Promise<Document[]> {
  return db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.purpose, "analysis"),
        eq(documents.status, "ocr_done"),
        isNull(documents.extractionJson),
      ),
    );
}

/**
 * Recupera docs huérfanos en `extract_running` sin update reciente.
 * Los vuelve a `ocr_done` para que un próximo claim los tome.
 */
async function recoverStaleExtract(investigationId: string, now: Date) {
  const cutoff = new Date(now.getTime() - STALE_RUNNING_MS);
  await db
    .update(documents)
    .set({
      status: "ocr_done",
      statusUpdatedAt: now,
      errorMessage: "Recovered stale extract_running",
    })
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.status, "extract_running"),
        lt(documents.statusUpdatedAt, cutoff),
      ),
    );
}

/**
 * Claim atómico para extracción. Llamadas concurrentes ven 0 claims.
 *
 * Filtra `extractionJson IS NULL`: si un doc fue recovered de extract_running
 * → ocr_done pero ya tenía extraction_json de una corrida previa, NO lo
 * re-extraemos (previene rebilling silencioso).
 */
export async function claimExtractDocs(
  investigationId: string,
): Promise<ClaimedExtractDoc[]> {
  const now = new Date();
  await recoverStaleExtract(investigationId, now);
  return db
    .update(documents)
    .set({
      status: "extract_running",
      statusUpdatedAt: now,
      errorMessage: null,
    })
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.purpose, "analysis"),
        eq(documents.status, "ocr_done"),
        isNull(documents.extractionJson),
      ),
    )
    .returning({
      id: documents.id,
      originalFilename: documents.originalFilename,
    });
}

/**
 * Bulk claim + process. Seguro frente a concurrencia.
 */
export async function runExtractionForInvestigation(
  investigationId: string,
): Promise<ExtractRunSummary> {
  const claimed = await claimExtractDocs(investigationId);
  const summary: ExtractRunSummary = {
    total: claimed.length,
    succeeded: 0,
    failed: 0,
    errors: [],
  };
  if (claimed.length === 0) return summary;

  const limit = pLimit(EXTRACT_CONCURRENCY);
  await Promise.all(
    claimed.map((c) =>
      limit(async () => {
        try {
          await processClaimedExtractDoc(c.id);
          summary.succeeded += 1;
        } catch (err) {
          summary.failed += 1;
          summary.errors.push({
            documentId: c.id,
            filename: c.originalFilename,
            message: err instanceof Error ? err.message : String(err),
          });
        }
      }),
    ),
  );
  return summary;
}
