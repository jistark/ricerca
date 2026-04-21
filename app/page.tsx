import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-24">
      <div className="w-full max-w-xl space-y-8">
        <header className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">
            PoC
          </p>
          <h1 className="text-4xl font-semibold tracking-tight">Ricerca</h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Hallazgos de investigación de usuario a partir de escaneos e
            imágenes de documentos.
          </p>
        </header>

        <section className="space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
          <p>
            Subí transcripciones, notas de campo, artefactos de workshop o
            feedback escrito. Ricerca extrae observaciones con citas textuales
            por documento y sintetiza hallazgos a nivel investigación.
          </p>
        </section>

        <div className="flex gap-3">
          <Link
            href="/investigations"
            className="inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Ver investigaciones
          </Link>
          <Link
            href="/investigations/new"
            className="inline-flex h-10 items-center rounded-md border border-zinc-200 px-4 text-sm font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
          >
            Nueva investigación
          </Link>
        </div>
      </div>
    </main>
  );
}
