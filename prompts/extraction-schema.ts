import { z } from "zod";

export const evidenceStrength = z.enum(["weak", "medium", "strong"]);

export const observationSchema = z.object({
  kind: z
    .enum(["quote", "paraphrase", "observation"])
    .describe(
      "quote = cita textual; paraphrase = síntesis de lo dicho; observation = hecho observado por el investigador",
    ),
  text: z
    .string()
    .describe(
      "Cita textual, paráfrasis o descripción de la observación. Preservá el idioma original.",
    ),
  attribution: z
    .string()
    .describe(
      "A quién/qué se atribuye según el tipo de research (participante, grupo, fuente, observador). Si el doc no identifica, usá 'anónimo'.",
    ),
  page_ref: z
    .string()
    .nullable()
    .describe("Página, sección o timestamp si el doc lo provee. null si no."),
  themes_tentative: z
    .array(z.string())
    .describe("1-3 temas hipotéticos que esta observación sugiere."),
  evidence_strength: evidenceStrength.describe(
    "Qué tan sólida es la evidencia: strong = cita textual directa; medium = paráfrasis clara; weak = inferencia o texto ambiguo.",
  ),
  notes: z
    .string()
    .nullable()
    .describe("Contexto del investigador o caveat. null si no aplica."),
});

export const perDocExtractionSchema = z.object({
  document_summary: z
    .string()
    .describe("Resumen de 2-3 frases en español sobre qué contiene el documento."),
  observations: z
    .array(observationSchema)
    .describe(
      "Observaciones extraídas del documento. Vacío si el doc no tiene contenido útil.",
    ),
  themes_tentative: z
    .array(
      z.object({
        label: z
          .string()
          .describe("Etiqueta corta del tema, en español, imperativa o nominal."),
        description: z
          .string()
          .describe("Descripción 1-2 frases de qué abarca el tema."),
        observation_indices: z
          .array(z.number())
          .describe(
            "Índices (0-based) de las observations del mismo output que soportan este tema.",
          ),
      }),
    )
    .describe("Temas emergentes en este documento. Se consolidan después en la síntesis."),
  coverage_of_objectives: z
    .array(
      z.object({
        objective_excerpt: z
          .string()
          .describe(
            "Frase corta del objetivo al que este doc aporta (o no aporta) evidencia.",
          ),
        status: z
          .enum(["supports", "contradicts", "unclear", "not_covered"])
          .describe(
            "Relación entre el contenido del doc y este objetivo.",
          ),
        comment: z.string().describe("Por qué, en 1-2 frases."),
      }),
    )
    .describe("Cómo este doc se relaciona con los objetivos declarados de la investigación."),
  missing_or_incomplete: z
    .array(z.string())
    .nullable()
    .describe(
      "Partes que parecen ilegibles, cortadas o incompletas en el OCR. null si no hay.",
    ),
  meta: z.object({
    language: z.string().describe("Idioma dominante detectado (ej: 'es-AR', 'es', 'en')."),
    likely_incomplete_ocr: z
      .boolean()
      .describe("true si el OCR parece incompleto o de baja calidad."),
  }),
});

export type PerDocExtraction = z.infer<typeof perDocExtractionSchema>;
export type Observation = z.infer<typeof observationSchema>;
