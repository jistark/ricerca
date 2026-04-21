// Compartido entre middleware (Edge) y server actions / API routes.
// No imports — el middleware no puede tocar server-only.

export const AUTH_COOKIE_NAME = "ricerca_access";
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 días
export const LOGIN_PATH = "/login";
export const LOGIN_API_PATH = "/api/auth/login";

/**
 * Comparación en tiempo constante de strings. Evita timing side-channels
 * sobre ACCESS_TOKEN. Equivale a `a === b` pero sin short-circuit.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
