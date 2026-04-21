import "server-only";
import type { LanguageModelUsage } from "ai";

// Claude Sonnet 4.6 pricing (USD per token). Update si cambian precios.
const PRICING = {
  input: 3 / 1_000_000,
  output: 15 / 1_000_000,
  cacheWrite: 3.75 / 1_000_000,
  cacheRead: 0.3 / 1_000_000,
};

export type UsageBreakdown = {
  /** Tokens de input "frescos" (no-cache). Se facturan al precio de input. */
  uncachedInputTokens: number;
  /** Tokens leídos desde cache ephemeral. Descuento ~90%. */
  cacheReadTokens: number;
  /** Tokens escritos al cache (primer hit). Premium ~25%. */
  cacheWriteTokens: number;
  /** Tokens de output (incluye reasoning/thinking, facturados igual). */
  outputTokens: number;
  /** Tokens de reasoning/thinking (subset de outputTokens). Solo informativo. */
  reasoningTokens: number | null;
  /** Total declarado de input (suma de las tres categorías). Solo informativo. */
  totalInputTokens: number;
};

/**
 * Extrae el breakdown de tokens desde la `usage` del AI SDK v6.
 * Nombres reales del SDK: `inputTokenDetails.{noCacheTokens,cacheReadTokens,cacheWriteTokens}`
 * y `outputTokenDetails.reasoningTokens`.
 */
export function extractUsage(usage: LanguageModelUsage): UsageBreakdown {
  const inputDetails = usage.inputTokenDetails;
  const outputDetails = usage.outputTokenDetails;
  const totalInput = usage.inputTokens ?? 0;
  const cacheRead = inputDetails?.cacheReadTokens ?? 0;
  const cacheWrite = inputDetails?.cacheWriteTokens ?? 0;
  // Si `noCacheTokens` no viene del provider pero sí cacheRead/cacheWrite,
  // derivarlo desde totalInput evita double-charging (counting cache tokens
  // al precio uncached y también al precio cache).
  const uncached =
    inputDetails?.noCacheTokens ?? Math.max(0, totalInput - cacheRead - cacheWrite);
  return {
    uncachedInputTokens: uncached,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
    outputTokens: usage.outputTokens ?? 0,
    reasoningTokens: outputDetails?.reasoningTokens ?? null,
    totalInputTokens: totalInput,
  };
}

export function computeClaudeCost(u: UsageBreakdown): number {
  return (
    u.uncachedInputTokens * PRICING.input +
    u.cacheWriteTokens * PRICING.cacheWrite +
    u.cacheReadTokens * PRICING.cacheRead +
    u.outputTokens * PRICING.output
  );
}
