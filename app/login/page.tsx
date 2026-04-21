import { LOGIN_API_PATH } from "@/lib/auth/constants";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next = "/", error } = await searchParams;
  const errorMessage =
    error === "invalid"
      ? "Token inválido."
      : error === "missing"
        ? "Ingresá un token."
        : null;

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-sm flex-1 items-center px-6 py-10">
      <div className="w-full space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">
            Acceso
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Ingresá tu token
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Ricerca está protegido con un token compartido. El token se envía
            por POST y se guarda como cookie httpOnly.
          </p>
        </div>

        <form
          method="POST"
          action={LOGIN_API_PATH}
          className="space-y-3"
          autoComplete="off"
        >
          <input type="hidden" name="next" value={next} />
          <label htmlFor="token" className="block text-sm font-medium">
            Token de acceso
          </label>
          <input
            id="token"
            name="token"
            type="password"
            required
            autoFocus
            className="flex h-10 w-full rounded-md border border-zinc-200 bg-transparent px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-800"
          />
          {errorMessage ? (
            <p className="text-xs text-red-600 dark:text-red-400">
              {errorMessage}
            </p>
          ) : null}
          <button
            type="submit"
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Ingresar
          </button>
        </form>
      </div>
    </main>
  );
}
