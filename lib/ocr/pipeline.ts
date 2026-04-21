import "server-only";
import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import pLimit from "p-limit";
import { db, documents } from "@/lib/db";
import type { Document } from "@/lib/db/schema";
import { fetchPrivateBytes } from "@/lib/storage/blob";
import { ocrBytes } from "./mistral";

const OCR_CONCURRENCY = 3;
const STALE_RUNNING_MS = 5 * 60 * 1000; // 5 min sin update = probablemente muerto

export type OcrRunSummary = {
  total: number;
  succeeded: number;
  failed: number;
  errors: { documentId: string; filename: string; message: string }[];
};

export type ClaimedOcrDoc = {
  id: string;
  originalFilename: string;
};

/**
 * Lista (readonly) de docs que podrían entrar al OCR.
 * No claima — solo cuenta para la UI.
 */
export async function listPendingForOcr(
  investigationId: string,
): Promise<Document[]> {
  return db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.investigationId, investigationId),
        inArray(documents.status, ["pending", "error"]),
        isNull(documents.ocrMarkdown),
      ),
    );
}

/**
 * Recupera docs huérfanos en `ocr_running` sin update en mucho tiempo.
 * Los vuelve a `pending` para que un próximo claim los pueda tomar.
 */
async function recoverStaleOcr(investigationId: string, now: Date) {
  const cutoff = new Date(now.getTime() - STALE_RUNNING_MS);
  await db
    .update(documents)
    .set({
      status: "pending",
      statusUpdatedAt: now,
      errorMessage: "Recovered stale ocr_running",
    })
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.status, "ocr_running"),
        lt(documents.statusUpdatedAt, cutoff),
      ),
    );
}

/**
 * Claim atómico: flipea docs elegibles a `ocr_running` y devuelve la lista
 * claimed. Llamadas concurrentes ven 0 claims (optimistic lock via WHERE).
 *
 * Filtros:
 * - status ∈ (pending, error): sólo los que necesitan OCR
 * - ocrMarkdown IS NULL: NO re-OCR docs que ya OCR'd bien
 *   (evita retrashar OCR bueno cuando el error fue en extracción)
 */
export async function claimOcrDocs(
  investigationId: string,
): Promise<ClaimedOcrDoc[]> {
  const now = new Date();
  await recoverStaleOcr(investigationId, now);
  const claimed = await db
    .update(documents)
    .set({
      status: "ocr_running",
      statusUpdatedAt: now,
      errorMessage: null,
    })
    .where(
      and(
        eq(documents.investigationId, investigationId),
        inArray(documents.status, ["pending", "error"]),
        isNull(documents.ocrMarkdown),
      ),
    )
    .returning({
      id: documents.id,
      originalFilename: documents.originalFilename,
    });
  return claimed;
}

/**
 * Procesa un doc que YA está claimed (status=ocr_running).
 * No reclama; asume el caller lo hizo. Al terminar → ocr_done o error.
 */
export async function processClaimedOcrDoc(documentId: string): Promise<void> {
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId));
  if (!doc) throw new Error(`Document ${documentId} no encontrado`);
  if (doc.status !== "ocr_running") {
    // Alguien más lo movió — nada que hacer.
    return;
  }
  try {
    const bytes = await fetchPrivateBytes(doc.blobUrl);
    const result = await ocrBytes({
      bytes,
      filename: doc.originalFilename,
    });
    // Guard: sólo persistir si el doc sigue `ocr_running`. Si recovery lo
    // flipeó a `pending` mientras procesábamos, descartá el resultado
    // (al próximo claim se re-procesa) en vez de sobrescribir estado válido.
    const written = await db
      .update(documents)
      .set({
        status: "ocr_done",
        statusUpdatedAt: new Date(),
        ocrMarkdown: result.markdown,
        ocrMetadata: result.metadata,
        ocrProvider: result.provider,
        ocrCostUsd: String(result.costUsd),
        pageCount: result.pageCount,
        processedAt: new Date(),
      })
      .where(
        and(
          eq(documents.id, documentId),
          eq(documents.status, "ocr_running"),
        ),
      )
      .returning({ id: documents.id });
    if (written.length === 0) {
      console.warn(
        `[ocr.pipeline] status moved mid-process for ${doc.originalFilename}, result discarded`,
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ocr.pipeline] falla", doc.originalFilename, err);
    await db
      .update(documents)
      .set({
        status: "error",
        statusUpdatedAt: new Date(),
        errorMessage: `OCR: ${message}`,
      })
      .where(
        and(
          eq(documents.id, documentId),
          eq(documents.status, "ocr_running"),
        ),
      );
    throw err;
  }
}

/**
 * Claim + process un único doc. Pensada para scripts / reprocesos manuales.
 * Si no puede claimar (ya está running o ya tiene OCR), throwea.
 */
export async function runOcrForDocument(documentId: string): Promise<void> {
  const now = new Date();
  const [claimed] = await db
    .update(documents)
    .set({
      status: "ocr_running",
      statusUpdatedAt: now,
      errorMessage: null,
    })
    .where(
      and(
        eq(documents.id, documentId),
        inArray(documents.status, ["pending", "error"]),
        isNull(documents.ocrMarkdown),
      ),
    )
    .returning({ id: documents.id });

  if (!claimed) {
    throw new Error(
      `Doc ${documentId} no está disponible para OCR (ya procesado, en curso, o no elegible).`,
    );
  }
  await processClaimedOcrDoc(documentId);
}

/**
 * Bulk claim + process. Usa pLimit para no saturar Mistral.
 * Seguro frente a concurrencia: un segundo caller ve 0 claims.
 */
export async function runOcrForInvestigation(
  investigationId: string,
): Promise<OcrRunSummary> {
  const claimed = await claimOcrDocs(investigationId);
  const summary: OcrRunSummary = {
    total: claimed.length,
    succeeded: 0,
    failed: 0,
    errors: [],
  };
  if (claimed.length === 0) return summary;

  const limit = pLimit(OCR_CONCURRENCY);
  await Promise.all(
    claimed.map((c) =>
      limit(async () => {
        try {
          await processClaimedOcrDoc(c.id);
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
