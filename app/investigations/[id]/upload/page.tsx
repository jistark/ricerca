import { notFound } from "next/navigation";
import Link from "next/link";
import { getInvestigation } from "@/lib/data/investigations";
import { researchTypeLabel } from "@/lib/research-types";
import { getDocTypes } from "@/lib/document-types";
import { UploadForm } from "./upload-form";

export const dynamic = "force-dynamic";

export default async function UploadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const inv = await getInvestigation(id);
  if (!inv) notFound();

  const docTypesByPurpose = {
    context: getDocTypes("context", inv.researchType),
    analysis: getDocTypes("analysis", inv.researchType),
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <div className="mb-6 flex items-center gap-2 text-xs text-zinc-500">
        <Link href="/investigations" className="hover:text-zinc-900 dark:hover:text-zinc-100">
          Investigaciones
        </Link>
        <span>/</span>
        <Link href={`/investigations/${inv.id}`} className="hover:text-zinc-900 dark:hover:text-zinc-100">
          {inv.name}
        </Link>
        <span>/</span>
        <span className="text-zinc-700 dark:text-zinc-300">Subir</span>
      </div>

      <div className="mb-8">
        <div className="mb-1 text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">
          {researchTypeLabel(inv.researchType)}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Subir documentos</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Los archivos seleccionados se suben con el mismo propósito, tipo y
          notas. Para tipos distintos, hacé una subida por cada tipo.
        </p>
      </div>

      <UploadForm
        investigationId={inv.id}
        researchType={inv.researchType}
        docTypesByPurpose={docTypesByPurpose}
      />
    </main>
  );
}
