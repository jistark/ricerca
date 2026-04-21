import type { Investigation } from "@/lib/db/schema";
import { researchTypeLabel } from "@/lib/research-types";
import { getPerTypePrompt } from "./per-type";

export const SYNTHESIS_PROMPT_BASE_VERSION = "synth-v1";

const SYNTH_BASE = `Sos un analista senior de research cualitativo.
Tu tarea: sintetizar las extracciones por-documento de UNA investigación en un conjunto consolidado de hallazgos que responda a los objetivos declarados.

# Principios de la síntesis

1. **Responder a los objetivos**: la síntesis ejecutiva y la sección \`objectives_coverage\` DEBEN responder explícitamente a cada objetivo declarado. Si un objetivo no tiene evidencia, decilo.
2. **Agregar, no repetir**: consolidá observaciones similares en temas. Si un tema aparece en 1 solo doc, marcá evidencia débil y mencionalo en \`frequency_note\`.
3. **Citas representativas**: cada tema y cobertura de objetivo debe estar apoyado en citas textuales (quotes) o paráfrasis claras, atribuidas al doc fuente (usar \`source_doc_filename\`).
4. **Contradicciones primero que síntesis**: si hay tensiones o disensos, exponé las posiciones enfrentadas con su evidencia antes de sugerir lectura.
5. **Gaps vs as-is**: contrastá lo observado contra las asunciones del as-is. Señalá todo punto donde la data muestra algo distinto a lo asumido.
6. **Honestidad metodológica**: si el n es bajo, si hay docs incompletos, si algún tema depende de evidencia débil → va a \`methodology_caveats\`. La confianza es parte del hallazgo.
7. **Oportunidades accionables**: las opportunities nacen de la evidencia, no de opiniones del analista. Cada oportunidad debe poder trazarse a observaciones concretas.
8. **Idioma**: respondé en español. Preservá citas en su idioma original.
9. **Output JSON**: devolvé SOLO el objeto JSON del schema provisto. Nunca inventes una cita — si no podés citar, usá paráfrasis y marcá la evidencia como medium/weak.`;

export type SynthesisPromptParts = {
  investigation: Pick<
    Investigation,
    "name" | "description" | "researchType" | "objectivesMd" | "asIsMd" | "instanceDetails"
  >;
  contextDocsMarkdown: Array<{ filename: string; markdown: string; docType: string }>;
};

export function buildSynthesisSystemPrompt({
  investigation,
  contextDocsMarkdown,
}: SynthesisPromptParts): string {
  const typeLabel = researchTypeLabel(investigation.researchType);
  const instance = (investigation.instanceDetails as
    | { name?: string; date?: string; notes?: string }
    | null) ?? null;
  const instanceBlock =
    instance && (instance.name || instance.date || instance.notes)
      ? `\n## Instancia\n${[
          instance.name ? `- Nombre: ${instance.name}` : null,
          instance.date ? `- Fecha: ${instance.date}` : null,
          instance.notes ? `- Notas: ${instance.notes}` : null,
        ]
          .filter(Boolean)
          .join("\n")}\n`
      : "";
  const contextBlock = contextDocsMarkdown.length
    ? `\n# Documentos de contexto (framing)\n${contextDocsMarkdown
        .map(
          (d) =>
            `\n## ${d.filename} (${d.docType})\n\n${d.markdown.trim() || "(vacío)"}`,
        )
        .join("\n")}\n`
    : "";

  return [
    SYNTH_BASE,
    `\n# Contexto de la investigación\n\n**Nombre**: ${investigation.name}\n**Tipo**: ${typeLabel}${investigation.description ? `\n**Descripción**: ${investigation.description}` : ""}${instanceBlock}\n## Objetivos\n${investigation.objectivesMd?.trim() || "(no declarados)"}\n\n## As-is / situación actual\n${investigation.asIsMd?.trim() || "(no declarado)"}${contextBlock}`,
    `\n# Consideraciones específicas según tipo de research\n\n${getPerTypePrompt(investigation.researchType)}`,
    `\n# Formato de salida\n\nObjeto JSON que matchee EXACTAMENTE el schema provisto. No incluyas texto fuera del JSON. Nunca inventes datos.`,
  ].join("\n");
}

export function buildSynthesisUserPrompt(
  extractions: Array<{
    filename: string;
    docType: string;
    docMetadataNotes: string | null;
    extractionJson: unknown;
  }>,
): string {
  const parts: string[] = [
    `# Extracciones por-documento a sintetizar`,
    ``,
    `Total de documentos: ${extractions.length}`,
    ``,
    `Cada bloque de abajo es el JSON estructurado producido por la extracción por-doc de un archivo. Sintetizá consolidando observaciones, agrupando por temas, comparando cobertura de objetivos y detectando contradicciones.`,
    ``,
    `---`,
    ``,
  ];

  extractions.forEach((e, i) => {
    parts.push(`## Doc #${i + 1}: ${e.filename} (${e.docType})`);
    if (e.docMetadataNotes) parts.push(`Notas: ${e.docMetadataNotes}`);
    parts.push(``);
    parts.push("```json");
    parts.push(JSON.stringify(e.extractionJson, null, 2));
    parts.push("```");
    parts.push(``);
  });

  parts.push(`---`);
  parts.push(``);
  parts.push(
    `Sintetizá ahora. Respondé con el JSON del schema de síntesis.`,
  );
  return parts.join("\n");
}
