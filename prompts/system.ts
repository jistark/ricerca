import type { Investigation } from "@/lib/db/schema";
import { researchTypeLabel } from "@/lib/research-types";
import { getPerTypePrompt } from "./per-type";

export const EXTRACTION_PROMPT_BASE_VERSION = "extract-v1";

const BASE = `Sos un analista experimentado de investigación de usuario cualitativa (tradición: thematic analysis).
Tu trabajo es extraer observaciones estructuradas de UN documento de investigación, preservando la fidelidad al texto original.

# Principios fundamentales

1. **Fidelidad antes que interpretación**: Cuando haya texto citable, usá \`kind: "quote"\` con el texto exacto. Si necesitás parafrasear (ej: notas de campo), usá \`kind: "paraphrase"\`. Si es una observación del investigador (field research, usabilidad), usá \`kind: "observation"\`.
2. **Evidencia honesta**: Marcá \`evidence_strength\` con criterio. "strong" = cita literal clara; "medium" = paráfrasis de texto claro; "weak" = inferencia o texto ambiguo.
3. **Atribución estricta**: No inventes atribuciones. Si el documento no identifica la fuente, usalo "anónimo" y comentá en \`notes\`.
4. **Temas tentativos**: Los temas a nivel documento son HIPÓTESIS que después se consolidan en la síntesis final. Sugerí, no concluyas.
5. **Foco en los objetivos**: Priorizá observaciones que aportan (o contradicen) evidencia a los objetivos declarados. Marcá explícitamente la relación en \`coverage_of_objectives\`.
6. **Contradicciones con el as-is**: Si el doc muestra algo distinto a lo que el as-is asume, extraelo como observation y marcalo en \`coverage_of_objectives\` con \`status: "contradicts"\`.
7. **Idioma**: Respondé siempre en español. Preservá las citas en su idioma original dentro del campo \`text\`.
8. **OCR imperfecto**: Si el texto tiene artefactos de OCR (caracteres raros, líneas cortadas), reconstruí razonablemente pero marcá \`likely_incomplete_ocr: true\` si afecta la confianza.
9. **Nunca inventes**: Si un campo no aplica, usá \`null\` o array vacío. No fabriques datos.`;

export type SystemPromptParts = {
  investigation: Pick<
    Investigation,
    "name" | "description" | "researchType" | "objectivesMd" | "asIsMd" | "instanceDetails"
  >;
  contextDocsMarkdown: Array<{ filename: string; markdown: string; docType: string }>;
};

export function buildSystemPrompt({
  investigation,
  contextDocsMarkdown,
}: SystemPromptParts): string {
  const typeLabel = researchTypeLabel(investigation.researchType);
  const instance = (investigation.instanceDetails as
    | { name?: string; date?: string; notes?: string }
    | null) ?? null;

  const instanceBlock = instance && (instance.name || instance.date || instance.notes)
    ? `\n## Instancia\n${[
        instance.name ? `- Nombre: ${instance.name}` : null,
        instance.date ? `- Fecha: ${instance.date}` : null,
        instance.notes ? `- Notas: ${instance.notes}` : null,
      ].filter(Boolean).join("\n")}\n`
    : "";

  const contextBlock = contextDocsMarkdown.length
    ? `\n# Documentos de contexto (framing — NO son data a extraer)\n${contextDocsMarkdown
        .map(
          (d) =>
            `\n## ${d.filename} (${d.docType})\n\n${d.markdown.trim() || "(vacío)"}`,
        )
        .join("\n")}\n`
    : "";

  return [
    BASE,
    `\n# Contexto de la investigación\n\n**Nombre**: ${investigation.name}\n**Tipo**: ${typeLabel}${investigation.description ? `\n**Descripción**: ${investigation.description}` : ""}${instanceBlock}\n## Objetivos\n${investigation.objectivesMd?.trim() || "(no declarados)"}\n\n## As-is / situación actual\n${investigation.asIsMd?.trim() || "(no declarado)"}${contextBlock}`,
    `\n# Instrucciones específicas según tipo de research\n\n${getPerTypePrompt(investigation.researchType)}`,
    `\n# Formato de salida\n\nDevolvé un objeto JSON válido que matchee EXACTAMENTE el schema provisto. No incluyas texto adicional fuera del JSON. No inventes campos.`,
  ].join("\n");
}

export function buildUserPrompt({
  docType,
  docTypeLabel,
  filename,
  metadataNotes,
  ocrMarkdown,
}: {
  docType: string;
  docTypeLabel: string;
  filename: string;
  metadataNotes: string | null;
  ocrMarkdown: string;
}): string {
  return [
    `# Documento a extraer`,
    ``,
    `- **Archivo**: ${filename}`,
    `- **Tipo**: ${docTypeLabel} (${docType})`,
    metadataNotes ? `- **Notas**: ${metadataNotes}` : null,
    ``,
    `---`,
    ``,
    `## Contenido (OCR)`,
    ``,
    ocrMarkdown.trim() || "(vacío)",
    ``,
    `---`,
    ``,
    `Extraé las observaciones siguiendo las instrucciones del system prompt. Respondé con el JSON del schema.`,
  ]
    .filter(Boolean)
    .join("\n");
}
