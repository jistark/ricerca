import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-base font-semibold tracking-tight">Ricerca</span>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">
            PoC
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link
            href="/investigations"
            className="text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-zinc-50"
          >
            Investigaciones
          </Link>
          <Link
            href="/investigations/new"
            className="inline-flex h-8 items-center rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Nueva
          </Link>
        </nav>
      </div>
    </header>
  );
}
