import { notFound } from "next/navigation";
import Link from "next/link";
import { getInvestigationWithDocs } from "@/lib/data/investigations";
import {
  totalOcrCostUsd,
  totalExtractionCostUsd,
} from "@/lib/data/documents";
import { researchTypeLabel } from "@/lib/research-types";
import { docTypeLabel } from "@/lib/document-types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Document, DocStatus } from "@/lib/db/schema";
import { OcrButton } from "./ocr-button";
import { ExtractButton } from "./extract-button";
import { SynthesisButton } from "./synthesis-button";
import { AutoRefresh } from "./auto-refresh";
import { MarkdownView } from "@/components/markdown-view";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const STATUS_LABEL: Record<DocStatus, string> = {
  pending: "Pendiente",
  ocr_running: "OCR en curso",
  ocr_done: "OCR listo",
  extract_running: "Extrayendo",
  extract_done: "Listo",
  error: "Error",
};

const STATUS_TONE: Record<DocStatus, string> = {
  pending: "text-zinc-500",
  ocr_running: "text-blue-600 dark:text-blue-400",
  ocr_done: "text-zinc-700 dark:text-zinc-300",
  extract_running: "text-blue-600 dark:text-blue-400",
  extract_done: "text-emerald-600 dark:text-emerald-400",
  error: "text-red-600 dark:text-red-400",
};

function MarkdownBlock({ value }: { value: string | null }) {
  if (!value) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">Vacío.</p>;
  }
  return <MarkdownView value={value} />;
}

function DocumentRow({
  doc,
  researchType,
}: {
  doc: Document;
  researchType: Parameters<typeof docTypeLabel>[2];
}) {
  const metadata = doc.docMetadata as { notes?: string } | null;
  const hasOcr = Boolean(doc.ocrMarkdown);
  const hasExtraction = Boolean(doc.extractionMd);
  const ocrCost = doc.ocrCostUsd ? Number(doc.ocrCostUsd) : 0;
  const extractCost = doc.extractionCostUsd ? Number(doc.extractionCostUsd) : 0;
  const totalCost = ocrCost + extractCost;
  return (
    <li className="border-t border-zinc-100 py-3 first:border-t-0 dark:border-zinc-900">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{doc.originalFilename}</p>
          <p className="text-xs text-zinc-500">
            {docTypeLabel(doc.docType, doc.purpose, researchType)}
            {doc.pageCount ? ` · ${doc.pageCount} págs` : null}
            {totalCost > 0 ? ` · $${totalCost.toFixed(4)}` : null}
          </p>
          {metadata?.notes ? (
            <p className="mt-1 text-xs text-zinc-500 line-clamp-1">
              {metadata.notes}
            </p>
          ) : null}
          {doc.errorMessage ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400 line-clamp-2">
              {doc.errorMessage}
            </p>
          ) : null}
        </div>
        <span className={`text-xs font-mono ${STATUS_TONE[doc.status]}`}>
          {STATUS_LABEL[doc.status]}
        </span>
      </div>
      {(hasOcr || hasExtraction) && (
        <div className="mt-2 space-y-2">
          {hasExtraction ? (
            <details
              className="rounded-md border border-emerald-100 bg-emerald-50/50 p-3 text-xs dark:border-emerald-900/40 dark:bg-emerald-900/10"
              open={false}
            >
              <summary className="cursor-pointer text-emerald-700 dark:text-emerald-400">
                Ver extracción
              </summary>
              <div className="mt-2 max-h-[32rem] overflow-auto">
                <MarkdownView value={doc.extractionMd ?? ""} />
              </div>
            </details>
          ) : null}
          {hasOcr ? (
            <details className="rounded-md bg-zinc-50 p-2 text-xs dark:bg-zinc-900">
              <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">
                Ver OCR
              </summary>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words text-zinc-800 dark:text-zinc-200">
                {doc.ocrMarkdown}
              </pre>
            </details>
          ) : null}
        </div>
      )}
    </li>
  );
}

export default async function InvestigationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const inv = await getInvestigationWithDocs(id);
  if (!inv) notFound();

  const instance = (inv.instanceDetails as
    | { name?: string; date?: string; notes?: string }
    | null) ?? null;
  const contextDocs = inv.documents.filter((d) => d.purpose === "context");
  const analysisDocs = inv.documents.filter((d) => d.purpose === "analysis");
  const pendingOcrCount = inv.documents.filter(
    (d) => d.status === "pending" || d.status === "error",
  ).length;
  const readyExtractionCount = inv.documents.filter(
    (d) => d.status === "ocr_done" && d.purpose === "analysis",
  ).length;
  const extractedCount = inv.documents.filter(
    (d) => d.status === "extract_done" && d.purpose === "analysis",
  ).length;
  const [ocrCost, extractionCost] = await Promise.all([
    totalOcrCostUsd(inv.id),
    totalExtractionCostUsd(inv.id),
  ]);
  const synthesisCost = Number(inv.synthesisCostUsd ?? 0);
  const totalCost = ocrCost + extractionCost + synthesisCost;
  const hasSynthesis = Boolean(inv.synthesisMd);
  const isSynthRunning = Boolean(inv.synthesisStartedAt);
  const hasRunningWork =
    inv.documents.some(
      (d) => d.status === "ocr_running" || d.status === "extract_running",
    ) || isSynthRunning;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <AutoRefresh active={hasRunningWork} />
      <div className="mb-6 flex items-center gap-2 text-xs text-zinc-500">
        <Link href="/investigations" className="hover:text-zinc-900 dark:hover:text-zinc-100">
          Investigaciones
        </Link>
        <span>/</span>
        <span className="text-zinc-700 dark:text-zinc-300">{inv.name}</span>
      </div>

      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">
            {researchTypeLabel(inv.researchType)}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{inv.name}</h1>
          {inv.description ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {inv.description}
            </p>
          ) : null}
        </div>
        <Link
          href={`/investigations/${inv.id}/upload`}
          className="shrink-0 inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Subir documentos
        </Link>
      </div>

      <div className="mb-6 rounded-md border border-zinc-200 bg-zinc-50/50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-600 dark:text-zinc-400">
            <span>
              <b>{inv.documents.length}</b> documento(s)
            </span>
            <span>
              <b>{pendingOcrCount}</b> pendientes de OCR
            </span>
            <span>
              <b>{readyExtractionCount}</b> listos para extraer
            </span>
            <span>
              Gasto total: <b>${totalCost.toFixed(4)}</b>
              <span className="ml-1 text-zinc-400">
                (OCR ${ocrCost.toFixed(4)} · extracción ${extractionCost.toFixed(4)} · síntesis ${synthesisCost.toFixed(4)})
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OcrButton investigationId={inv.id} pendingCount={pendingOcrCount} />
            <ExtractButton
              investigationId={inv.id}
              readyCount={readyExtractionCount}
            />
            <SynthesisButton
              investigationId={inv.id}
              extractedCount={extractedCount}
              hasSynthesis={hasSynthesis}
              isRunning={isSynthRunning}
            />
          </div>
        </div>
      </div>

      {inv.synthesisMd ? (
        <Card className="mb-8 border-emerald-200 bg-emerald-50/30 dark:border-emerald-900 dark:bg-emerald-900/10">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <CardTitle className="text-base">Hallazgos (síntesis)</CardTitle>
                <CardDescription>
                  Síntesis cross-doc consolidando observaciones, temas,
                  contradicciones y cobertura de objetivos.
                </CardDescription>
              </div>
              <div className="flex flex-col items-end gap-2">
                {inv.synthesisUpdatedAt ? (
                  <span className="text-[11px] font-mono text-zinc-500">
                    {new Date(inv.synthesisUpdatedAt).toLocaleString("es-AR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                ) : null}
                <div className="flex gap-1 text-[11px]">
                  <a
                    href={`/api/investigations/${inv.id}/export?format=md`}
                    className="inline-flex h-7 items-center rounded border border-zinc-300 px-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    .md
                  </a>
                  <a
                    href={`/api/investigations/${inv.id}/export?format=docx`}
                    className="inline-flex h-7 items-center rounded border border-zinc-300 px-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    .docx
                  </a>
                  <a
                    href={`/api/investigations/${inv.id}/export?format=json`}
                    className="inline-flex h-7 items-center rounded border border-zinc-300 px-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    .json
                  </a>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <MarkdownView value={inv.synthesisMd} />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6">
        {instance && (instance.name || instance.date || instance.notes) ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Instancia</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {instance.name ? <div><span className="text-zinc-500">Nombre: </span>{instance.name}</div> : null}
              {instance.date ? <div><span className="text-zinc-500">Fecha: </span>{instance.date}</div> : null}
              {instance.notes ? <div className="mt-2"><span className="text-zinc-500">Notas: </span>{instance.notes}</div> : null}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Objetivos</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownBlock value={inv.objectivesMd} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">As-is</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownBlock value={inv.asIsMd} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Documentos de contexto{" "}
              <span className="text-xs font-normal text-zinc-500">
                ({contextDocs.length})
              </span>
            </CardTitle>
            <CardDescription>
              Enmarcan la investigación. Van al system prompt (con caching) y
              no se analizan como data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {contextDocs.length === 0 ? (
              <p className="text-sm text-zinc-500">Todavía no subiste contexto.</p>
            ) : (
              <ul>
                {contextDocs.map((doc) => (
                  <DocumentRow key={doc.id} doc={doc} researchType={inv.researchType} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Documentos de análisis{" "}
              <span className="text-xs font-normal text-zinc-500">
                ({analysisDocs.length})
              </span>
            </CardTitle>
            <CardDescription>
              La data cruda. Cada doc pasa por OCR y extracción por-doc.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analysisDocs.length === 0 ? (
              <p className="text-sm text-zinc-500">Todavía no subiste análisis.</p>
            ) : (
              <ul>
                {analysisDocs.map((doc) => (
                  <DocumentRow key={doc.id} doc={doc} researchType={inv.researchType} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
