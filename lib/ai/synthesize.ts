import "server-only";
import { generateObject } from "ai";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, documents, investigations } from "@/lib/db";
import {
  buildSynthesisSystemPrompt,
  buildSynthesisUserPrompt,
  SYNTHESIS_PROMPT_BASE_VERSION,
} from "@/prompts/synthesis-prompt";
import { synthesisSchema, type Synthesis } from "@/prompts/synthesis-schema";
import { buildPromptVersion } from "@/prompts/hash";
import { computeClaudeCost, extractUsage } from "./cost";

const MODEL = "anthropic/claude-sonnet-4-6";
const THINKING_BUDGET = 16000;

export async function synthesizeInvestigation(investigationId: string): Promise<void> {
  const [inv] = await db
    .select()
    .from(investigations)
    .where(eq(investigations.id, investigationId));
  if (!inv) throw new Error("Investigación no encontrada");

  const analysisDocs = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.purpose, "analysis"),
        isNotNull(documents.extractionJson),
      ),
    );

  if (analysisDocs.length === 0) {
    throw new Error(
      "No hay documentos de análisis con extracción. Corré extracción primero.",
    );
  }

  const contextDocs = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.investigationId, investigationId),
        eq(documents.purpose, "context"),
      ),
    );
  const contextDocsMarkdown = contextDocs
    .filter((d) => d.ocrMarkdown)
    .map((d) => ({
      filename: d.originalFilename,
      docType: d.docType,
      markdown: d.ocrMarkdown ?? "",
    }));

  const systemPrompt = buildSynthesisSystemPrompt({
    investigation: inv,
    contextDocsMarkdown,
  });
  const userPrompt = buildSynthesisUserPrompt(
    analysisDocs.map((d) => ({
      filename: d.originalFilename,
      docType: d.docType,
      docMetadataNotes:
        (d.docMetadata as { notes?: string } | null)?.notes ?? null,
      extractionJson: d.extractionJson,
    })),
  );
  const promptVersion = buildPromptVersion({
    baseVersion: SYNTHESIS_PROMPT_BASE_VERSION,
    model: MODEL,
    thinkingBudget: THINKING_BUDGET,
    systemPrompt,
    userPrompt,
  });

  const result = await generateObject({
    model: MODEL,
    schema: synthesisSchema,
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

  const markdown = synthesisToMarkdown(result.object, inv.name);

  await db
    .update(investigations)
    .set({
      synthesisJson: result.object,
      synthesisMd: markdown,
      synthesisUpdatedAt: new Date(),
      synthesisPromptVersion: promptVersion,
      synthesisModel: MODEL,
      synthesisTokensIn: usage.totalInputTokens,
      synthesisTokensOut: usage.outputTokens,
      synthesisTokensThinking: usage.reasoningTokens,
      synthesisCostUsd: String(cost),
      updatedAt: new Date(),
    })
    .where(eq(investigations.id, investigationId));
}

function synthesisToMarkdown(s: Synthesis, investigationName: string): string {
  const p: string[] = [];
  p.push(`# ${investigationName} — hallazgos`);
  p.push(``);
  p.push(`## Síntesis ejecutiva`);
  p.push(``);
  p.push(s.executive_summary);
  p.push(``);

  if (s.themes.length) {
    p.push(`## Temas`);
    p.push(``);
    s.themes.forEach((t, i) => {
      p.push(
        `### ${i + 1}. ${t.label} _· evidencia ${t.evidence_strength}_`,
      );
      p.push(``);
      p.push(t.description);
      p.push(``);
      p.push(`_${t.frequency_note}_`);
      p.push(``);
      if (t.representative_quotes.length) {
        p.push(`**Citas representativas**:`);
        p.push(``);
        t.representative_quotes.forEach((q) => {
          p.push(
            `> ${q.text}\n>\n> — _${q.attribution}_ · \`${q.source_doc_filename}\``,
          );
          p.push(``);
        });
      }
    });
  }

  if (s.contradictions.length) {
    p.push(`## Contradicciones`);
    p.push(``);
    s.contradictions.forEach((c, i) => {
      p.push(`### Contradicción ${i + 1}`);
      p.push(``);
      p.push(c.description);
      p.push(``);
      c.sides.forEach((side) => {
        p.push(`- **${side.position}**`);
        side.evidence.forEach((q) => {
          p.push(
            `  - > ${q.text} — _${q.attribution}_ · \`${q.source_doc_filename}\``,
          );
        });
      });
      p.push(``);
    });
  }

  p.push(`## Cobertura de objetivos`);
  p.push(``);
  s.objectives_coverage.forEach((oc) => {
    p.push(`### ${oc.objective_excerpt}`);
    p.push(``);
    p.push(`_Estado_: \`${oc.status}\``);
    p.push(``);
    p.push(oc.key_findings);
    p.push(``);
    if (oc.evidence_quotes.length) {
      oc.evidence_quotes.forEach((q) => {
        p.push(
          `> ${q.text} — _${q.attribution}_ · \`${q.source_doc_filename}\``,
        );
      });
      p.push(``);
    }
  });

  if (s.as_is_gaps.length) {
    p.push(`## Gaps vs as-is`);
    p.push(``);
    s.as_is_gaps.forEach((g) => {
      p.push(`- **As-is asumía**: ${g.as_is_statement}`);
      p.push(`  **Observado**: ${g.observed}`);
      p.push(`  **Gap**: ${g.gap_description}`);
      p.push(``);
    });
  }

  if (s.opportunities.length) {
    p.push(`## Oportunidades`);
    p.push(``);
    s.opportunities.forEach((o) => {
      p.push(`### ${o.label} _· prioridad ${o.priority}_`);
      p.push(o.description);
      p.push(``);
      p.push(`_Rationale_: ${o.rationale}`);
      p.push(``);
    });
  }

  if (s.next_research_steps.length) {
    p.push(`## Próximos pasos de investigación`);
    p.push(``);
    s.next_research_steps.forEach((n) => p.push(`- ${n}`));
    p.push(``);
  }

  if (s.methodology_caveats.length) {
    p.push(`## Caveats metodológicos`);
    p.push(``);
    s.methodology_caveats.forEach((c) => p.push(`- ${c}`));
    p.push(``);
  }

  p.push(`---`);
  p.push(
    `_Docs analizados: ${s.meta.docs_analyzed}. ${s.meta.synthesis_timestamp_note}_`,
  );
  return p.join("\n");
}
