import { createHash } from "node:crypto";

/**
 * Hash estable de un prompt (o cualquier string determinístico).
 * Usado para `prompt_version` en DB — reproducibilidad del audit trail.
 *
 * IMPORTANTE: el prompt_version almacenado debe incluir TODAS las variables
 * que afectan el output — modelo, thinking budget, etc. — no solo el prompt
 * literal. Usá `buildPromptVersion` para componer consistentemente.
 */
export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

export function buildPromptVersion(parts: {
  baseVersion: string;
  model: string;
  thinkingBudget: number;
  systemPrompt: string;
  /**
   * Hash separado para el user prompt. Clave para reproducibilidad:
   * el user prompt contiene el OCR del doc — si el OCR se re-ejecuta y
   * cambia, la extracción obtenida es distinta, y eso debe verse en el
   * version string.
   */
  userPrompt: string;
}): string {
  const { baseVersion, model, thinkingBudget, systemPrompt, userPrompt } =
    parts;
  const configHash = hashText(`${model}:thinking${thinkingBudget}`);
  const systemHash = hashText(systemPrompt);
  const userHash = hashText(userPrompt);
  return `${baseVersion}:${configHash}:${systemHash}:${userHash}`;
}
