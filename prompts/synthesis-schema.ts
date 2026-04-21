import { z } from "zod";
import { evidenceStrength } from "./extraction-schema";

const objectiveStatus = z.enum([
  "addressed",
  "partially_addressed",
  "not_addressed",
  "contradicted",
]);

const priority = z.enum(["high", "medium", "low"]);

const quoteRefSchema = z.object({
  text: z.string().describe("Cita textual (o paráfrasis clara)"),
  attribution: z.string().describe("A quién se atribuye"),
  source_doc_filename: z
    .string()
    .describe("Nombre del archivo fuente del que salió la cita"),
  source_doc_type: z
    .string()
    .describe("Tipo de documento fuente (ej: interview_transcript)"),
});

export const synthesisSchema = z.object({
  executive_summary: z
    .string()
    .describe(
      "Síntesis ejecutiva en español. 3-5 párrafos cortos. Responde a los objetivos de la investigación en prosa.",
    ),
  themes: z
    .array(
      z.object({
        label: z.string().describe("Etiqueta corta del tema"),
        description: z
          .string()
          .describe("Descripción 2-3 frases de qué abarca el tema y por qué importa."),
        evidence_strength: evidenceStrength.describe(
          "Fuerza agregada de la evidencia que soporta este tema.",
        ),
        representative_quotes: z
          .array(quoteRefSchema)
          .describe("2-4 citas representativas, ideal de distintos documentos."),
        frequency_note: z
          .string()
          .describe(
            "Descripción textual de frecuencia/presencia del tema: en cuántos docs apareció, señal vs ruido.",
          ),
      }),
    )
    .describe("Temas consolidados a nivel investigación."),
  contradictions: z
    .array(
      z.object({
        description: z
          .string()
          .describe("Descripción de la contradicción observada."),
        sides: z
          .array(
            z.object({
              position: z
                .string()
                .describe("Una de las posiciones contradictorias."),
              evidence: z
                .array(quoteRefSchema)
                .describe("1-3 citas que soportan esta posición."),
            }),
          )
          .describe("Las posiciones enfrentadas."),
      }),
    )
    .describe(
      "Contradicciones entre docs o dentro del mismo participante. Array vacío si no hay.",
    ),
  objectives_coverage: z
    .array(
      z.object({
        objective_excerpt: z
          .string()
          .describe("Objetivo al que se responde, citado textualmente o parafraseado cortito."),
        status: objectiveStatus,
        key_findings: z
          .string()
          .describe("Resumen narrativo de los hallazgos relevantes a este objetivo."),
        evidence_quotes: z
          .array(quoteRefSchema)
          .describe("1-3 citas centrales que aportan a este objetivo."),
      }),
    )
    .describe("Cobertura explícita de cada objetivo declarado."),
  as_is_gaps: z
    .array(
      z.object({
        as_is_statement: z
          .string()
          .describe("Afirmación del as-is que se contrasta con lo observado."),
        observed: z
          .string()
          .describe("Qué se observó en la data."),
        gap_description: z
          .string()
          .describe("Descripción del gap y su implicancia."),
      }),
    )
    .describe(
      "Gaps entre lo que el as-is asumía y lo observado. Array vacío si no aplica o no se detectaron.",
    ),
  opportunities: z
    .array(
      z.object({
        label: z.string(),
        description: z.string(),
        priority: priority,
        rationale: z
          .string()
          .describe("Por qué esta oportunidad surge de la evidencia."),
      }),
    )
    .describe("Oportunidades de diseño/producto inferidas de la evidencia."),
  next_research_steps: z
    .array(z.string())
    .describe(
      "Preguntas o investigaciones que quedan pendientes. Array vacío si no aplica.",
    ),
  methodology_caveats: z
    .array(z.string())
    .describe(
      "Caveats metodológicos relevantes (n chico, docs incompletos, evidencia débil en temas clave).",
    ),
  meta: z.object({
    docs_analyzed: z
      .number()
      .describe("Cantidad de docs de análisis considerados en la síntesis."),
    synthesis_timestamp_note: z
      .string()
      .describe(
        "Nota corta indicando contexto de cuándo/con qué versión se hizo la síntesis.",
      ),
  }),
});

export type Synthesis = z.infer<typeof synthesisSchema>;
