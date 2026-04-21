"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import pLimit from "p-limit";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db, investigations } from "@/lib/db";
import { claimOcrDocs, processClaimedOcrDoc } from "@/lib/ocr/pipeline";
import {
  claimExtractDocs,
  processClaimedExtractDoc,
} from "@/lib/ai/extract-pipeline";
import { synthesizeInvestigation } from "@/lib/ai/synthesize";

const OCR_BG_CONCURRENCY = 3;
const EXTRACT_BG_CONCURRENCY = 3;

export type OcrActionState = {
  enqueued?: number;
  error?: string;
};

/**
 * OCR: bulk claim SINCRÓNICO (race-safe) + work en background via after().
 *
 * Un segundo click entre el return y el primer auto-refresh encuentra los
 * docs ya en ocr_running y claima 0, evitando doble pago.
 */
export async function startOcrAction(
  investigationId: string,
  _prev: OcrActionState,
): Promise<OcrActionState> {
  try {
    const claimed = await claimOcrDocs(investigationId);
    if (claimed.length === 0) {
      return { error: "No hay documentos pendientes." };
    }
    revalidatePath(`/investigations/${investigationId}`);
    after(async () => {
      const limit = pLimit(OCR_BG_CONCURRENCY);
      await Promise.all(
        claimed.map((c) =>
          limit(() =>
            processClaimedOcrDoc(c.id).catch((err) => {
              console.error("[after OCR]", c.originalFilename, err);
            }),
          ),
        ),
      );
    });
    return { enqueued: claimed.length };
  } catch (err) {
    console.error("[startOcrAction]", err);
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export type ExtractActionState = {
  enqueued?: number;
  error?: string;
};

export async function startExtractionAction(
  investigationId: string,
  _prev: ExtractActionState,
): Promise<ExtractActionState> {
  try {
    const claimed = await claimExtractDocs(investigationId);
    if (claimed.length === 0) {
      return {
        error: "No hay documentos con OCR listo para extraer.",
      };
    }
    revalidatePath(`/investigations/${investigationId}`);
    after(async () => {
      const limit = pLimit(EXTRACT_BG_CONCURRENCY);
      await Promise.all(
        claimed.map((c) =>
          limit(() =>
            processClaimedExtractDoc(c.id).catch((err) => {
              console.error("[after EXTRACT]", c.originalFilename, err);
            }),
          ),
        ),
      );
    });
    return { enqueued: claimed.length };
  } catch (err) {
    console.error("[startExtractionAction]", err);
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export type SynthesisActionState = {
  enqueued?: boolean;
  error?: string;
};

const SYNTHESIS_STALE_MS = 15 * 60 * 1000;

/**
 * Claim atómico sobre investigations.synthesis_started_at. Si ya hay una
 * corrida activa (y no es stale), devuelve error. Esto previene double-fire
 * (doble cobro de Claude + last-writer-wins sobre synthesis_md).
 */
export async function startSynthesisAction(
  investigationId: string,
  _prev: SynthesisActionState,
): Promise<SynthesisActionState> {
  try {
    const now = new Date();
    const staleCutoff = new Date(now.getTime() - SYNTHESIS_STALE_MS);

    const [claimed] = await db
      .update(investigations)
      .set({ synthesisStartedAt: now })
      .where(
        and(
          eq(investigations.id, investigationId),
          or(
            isNull(investigations.synthesisStartedAt),
            lt(investigations.synthesisStartedAt, staleCutoff),
          ),
        ),
      )
      .returning({ id: investigations.id });

    if (!claimed) {
      return {
        error:
          "Ya hay una síntesis en curso. Esperá a que termine (o pasá 15 min).",
      };
    }

    revalidatePath(`/investigations/${investigationId}`);

    after(async () => {
      try {
        await synthesizeInvestigation(investigationId);
      } catch (err) {
        console.error("[after synthesis]", err);
      } finally {
        // Limpiar el lock aun si hay error (el `error` no bloquea re-run).
        await db
          .update(investigations)
          .set({ synthesisStartedAt: null })
          .where(eq(investigations.id, investigationId));
      }
    });

    return { enqueued: true };
  } catch (err) {
    console.error("[startSynthesisAction]", err);
    return {
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
