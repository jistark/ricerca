import Link from "next/link";
import { listInvestigations } from "@/lib/data/investigations";
import { researchTypeLabel } from "@/lib/research-types";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function InvestigationsPage() {
  const items = await listInvestigations();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Investigaciones</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {items.length === 0
              ? "No hay investigaciones todavía. Creá la primera para empezar."
              : `${items.length} ${items.length === 1 ? "investigación" : "investigaciones"}`}
          </p>
        </div>
        <Link
          href="/investigations/new"
          className="inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Nueva investigación
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          Tu primera investigación te va a pedir objetivos, tipo de research y
          contexto. Después subís los docs y sintetizás hallazgos.
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((inv) => (
            <li key={inv.id}>
              <Link href={`/investigations/${inv.id}`} className="block">
                <Card className="transition-colors hover:border-zinc-400 dark:hover:border-zinc-600">
                  <CardHeader>
                    <CardTitle className="line-clamp-1">{inv.name}</CardTitle>
                    <CardDescription>
                      {researchTypeLabel(inv.researchType)}
                    </CardDescription>
                  </CardHeader>
                  {inv.description ? (
                    <CardContent>
                      <p className="line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
                        {inv.description}
                      </p>
                    </CardContent>
                  ) : null}
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
