// server-only: intencionalmente excluido del Edge Runtime (middleware).
// middleware.ts lee process.env directo por esa razón.
import "server-only";
import { z } from "zod";

/**
 * Env schema. Fail-fast at module load si falta algo crítico — los errores
 * silenciosos son más caros que un crash temprano.
 *
 * Campos requeridos para correr la app:
 * - DATABASE_URL, BLOB_READ_WRITE_TOKEN, MISTRAL_API_KEY
 * - VERCEL_OIDC_TOKEN o AI_GATEWAY_API_KEY o ANTHROPIC_API_KEY (uno de los tres)
 */
const schema = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL es requerido"),
    BLOB_READ_WRITE_TOKEN: z.string().min(1, "BLOB_READ_WRITE_TOKEN es requerido"),
    MISTRAL_API_KEY: z.string().min(1, "MISTRAL_API_KEY es requerido"),
    VERCEL_OIDC_TOKEN: z.string().optional(),
    AI_GATEWAY_API_KEY: z.string().optional(),
    ANTHROPIC_API_KEY: z.string().optional(),
    ACCESS_TOKEN: z.string().optional(),
    SKIP_ENV_VALIDATION: z.string().optional(),
  })
  .refine(
    (v) =>
      Boolean(v.VERCEL_OIDC_TOKEN || v.AI_GATEWAY_API_KEY || v.ANTHROPIC_API_KEY),
    {
      message:
        "Falta credencial para LLM: seteá alguno de VERCEL_OIDC_TOKEN (auto via vercel env pull), AI_GATEWAY_API_KEY, o ANTHROPIC_API_KEY.",
    },
  );

const parsed = schema.safeParse(process.env);

// Sólo aceptá "1" o "true" como bypass — "false" y otros strings son truthy
// en JS y llevaban a bypass silencioso.
const BYPASS_VALUES = new Set(["1", "true", "yes"]);
const skipValidation = BYPASS_VALUES.has(
  (process.env.SKIP_ENV_VALIDATION ?? "").toLowerCase(),
);

if (!parsed.success && !skipValidation) {
  const issues = parsed.error.issues
    .map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
  throw new Error(
    `\n[env] Configuración inválida:\n${issues}\n\n` +
      `Corré \`vercel env pull .env.local --yes\` para refrescar, ` +
      `o seteá SKIP_ENV_VALIDATION=1 para bypass (solo dev).\n`,
  );
}

export const env = (parsed.success ? parsed.data : {}) as z.infer<
  typeof schema
>;

export function requireEnv<K extends keyof typeof env>(key: K): string {
  const v = env[key];
  if (!v) throw new Error(`Missing required env var: ${String(key)}`);
  return v;
}
