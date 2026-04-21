import "server-only";
import { generateObject } from "ai";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, documents, investigations } from "@/lib/db";
import { docTypeLabel } from "@/lib/document-types";
import {
  buildSystemPrompt,
  buildUserPrompt,
  EXTRACTION_PROMPT_BASE_VERSION,
} from "@/prompts/system";
import { perDocExtractionSchema } from "@/prompts/extraction-schema";
import { buildPromptVersion } from "@/prompts/hash";
import { computeClaudeCost, extractUsage } from "./cost";

const MODEL = "anthropic/claude-sonnet-4-6";
const THINKING_BUDGET = 4000;

/**
 * Procesa un doc que YA está claimed (status=extract_running).
 * No reclama — asume el caller lo hizo. Al terminar → extract_done o error.
 */
export async function processClaimedExtractDoc(
  documentId: string,
): Promise<void> {
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId));
  if (!doc) throw new Error(`Document ${documentId} no encontrado`);
  if (doc.status !== "extract_running") {
    return; // ya no está claimed por nosotros
  }
  if (doc.purpose !== "analysis") {
    throw new Error("Solo se extraen documentos purpose=analysis");
  }
  if (!doc.ocrMarkdown) {
    throw new Error("Documento sin OCR previo — correr OCR primero.");
  }

  const [inv] = await db
    .select()
    .from(investigations)
    .where(eq(investigations.id, doc.investigationId));
  if (!inv) throw new Error("Investigación no encontrada");

  // Context docs (purpose=context, con OCR listo) → system prompt.
  // Filtro en SQL para no traer todos los docs de análisis.
  const contextDocs = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.investigationId, inv.id),
        eq(documents.purpose, "context"),
        isNotNull(documents.ocrMarkdown),
      ),
    );
  const contextDocsMarkdown = contextDocs.map((d) => ({
    filename: d.originalFilename,
    docType: d.docType,
    markdown: d.ocrMarkdown ?? "",
  }));

  const systemPrompt = buildSystemPrompt({
    investigation: inv,
    contextDocsMarkdown,
  });
  const metadata = (doc.docMetadata as { notes?: string } | null) ?? null;
  const userPrompt = buildUserPrompt({
    docType: doc.docType,
    docTypeLabel: docTypeLabel(doc.docType, doc.purpose, inv.researchType),
    filename: doc.originalFilename,
    metadataNotes: metadata?.notes ?? null,
    ocrMarkdown: doc.ocrMarkdown,
  });
  const promptVersion = buildPromptVersion({
    baseVersion: EXTRACTION_PROMPT_BASE_VERSION,
    model: MODEL,
    thinkingBudget: THINKING_BUDGET,
    systemPrompt,
    userPrompt,
  });

  try {
    const result = await generateObject({
      model: MODEL,
      schema: perDocExtractionSchema,
      messages: [
        {
          role: "system",
          content: systemPrompt,
          providerOptions: {
            anthropic: { cacheControl: { type: "ephemeral" } },
          },
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
      providerOptions: {
        anthropic: {
          thinking: { type: "enabled", budgetTokens: THINKING_BUDGET },
        },
      },
    });

    const usage = extractUsage(result.usage);
    const cost = computeClaudeCost(usage);
    const extractionMd = toMarkdown(result.object);

    // Guard: sólo persistir si el doc sigue `extract_running`. Descartar
    // resultados obsoletos previene corrupción si recovery lo movió.
    const written = await db
      .update(documents)
      .set({
        status: "extract_done",
        statusUpdatedAt: new Date(),
        extractionJson: result.object,
        extractionMd,
        extractionPromptVersion: promptVersion,
        extractionModel: MODEL,
        extractionTokensIn: usage.totalInputTokens,
        extractionTokensOut: usage.outputTokens,
        extractionTokensThinking: usage.reasoningTokens,
        extractionCostUsd: String(cost),
        processedAt: new Date(),
      })
      .where(
        and(
          eq(documents.id, doc.id),
          eq(documents.status, "extract_running"),
        ),
      )
      .returning({ id: documents.id });
    if (written.length === 0) {
      console.warn(
        `[extract] status moved mid-process for ${doc.originalFilename}, result discarded`,
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[extract] falla", doc.originalFilename, err);
    await db
      .update(documents)
      .set({
        status: "error",
        statusUpdatedAt: new Date(),
        errorMessage: `EXTRACT: ${message}`,
      })
      .where(
        and(
          eq(documents.id, doc.id),
          eq(documents.status, "extract_running"),
        ),
      );
    throw err;
  }
}

/**
 * Claim + process de un único doc. Usada por scripts.
 * Atómico: si el doc no está en ocr_done/analysis, throwea.
 */
export async function extractFromDocument(documentId: string): Promise<void> {
  const now = new Date();
  const [claimed] = await db
    .update(documents)
    .set({
      status: "extract_running",
      statusUpdatedAt: now,
      errorMessage: null,
    })
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.purpose, "analysis"),
        inArray(documents.status, ["ocr_done"]),
      ),
    )
    .returning({ id: documents.id });

  if (!claimed) {
    throw new Error(
      `Doc ${documentId} no está disponible para extracción (requiere status=ocr_done y purpose=analysis).`,
    );
  }
  await processClaimedExtractDoc(documentId);
}

function toMarkdown(
  o: import("@/prompts/extraction-schema").PerDocExtraction,
): string {
  const parts: string[] = [];
  parts.push(`# Extracción por-doc`);
  parts.push(``);
  parts.push(`**Resumen**: ${o.document_summary}`);
  parts.push(``);

  parts.push(`## Observaciones (${o.observations.length})`);
  parts.push(``);
  o.observations.forEach((ob, i) => {
    parts.push(
      `### ${i + 1}. ${ob.kind.toUpperCase()} · ${ob.evidence_strength}`,
    );
    parts.push(``);
    parts.push(`> ${ob.text.replace(/\n/g, "\n> ")}`);
    parts.push(``);
    parts.push(
      `— _${ob.attribution}_${ob.page_ref ? ` · ${ob.page_ref}` : ""}`,
    );
    if (ob.themes_tentative.length) {
      parts.push(
        `Temas: ${ob.themes_tentative.map((t) => `\`${t}\``).join(" · ")}`,
      );
    }
    if (ob.notes) parts.push(`Notas: ${ob.notes}`);
    parts.push(``);
  });

  if (o.themes_tentative.length) {
    parts.push(`## Temas tentativos`);
    parts.push(``);
    o.themes_tentative.forEach((t) => {
      parts.push(`### ${t.label}`);
      parts.push(t.description);
      if (t.observation_indices.length) {
        parts.push(
          `_Observaciones: ${t.observation_indices.map((i) => `#${i + 1}`).join(", ")}_`,
        );
      }
      parts.push(``);
    });
  }

  parts.push(`## Cobertura de objetivos`);
  parts.push(``);
  o.coverage_of_objectives.forEach((c) => {
    parts.push(
      `- **${c.objective_excerpt}** — \`${c.status}\` · ${c.comment}`,
    );
  });
  parts.push(``);

  if (o.missing_or_incomplete && o.missing_or_incomplete.length) {
    parts.push(`## Partes incompletas o ilegibles`);
    o.missing_or_incomplete.forEach((m) => parts.push(`- ${m}`));
    parts.push(``);
  }

  parts.push(
    `_Idioma: ${o.meta.language}. OCR posiblemente incompleto: ${o.meta.likely_incomplete_ocr ? "sí" : "no"}._`,
  );

  return parts.join("\n");
}
