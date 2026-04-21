"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DocPurpose, ResearchType } from "@/lib/db/schema";
import type { DocTypeOption } from "@/lib/document-types";
import {
  uploadDocumentsAction,
  type UploadState,
} from "./actions";

const ACCEPT =
  "application/pdf,image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif";

const initial: UploadState = { ok: false };

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors || errors.length === 0) return null;
  return (
    <p className="text-xs text-red-600 dark:text-red-400">{errors.join(" · ")}</p>
  );
}

function SubmitButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || count === 0}
      className="inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      {pending
        ? "Subiendo..."
        : count === 0
          ? "Seleccioná archivos"
          : `Subir ${count} archivo${count === 1 ? "" : "s"}`}
    </button>
  );
}

export function UploadForm({
  investigationId,
  researchType,
  docTypesByPurpose,
}: {
  investigationId: string;
  researchType: ResearchType;
  docTypesByPurpose: Record<DocPurpose, DocTypeOption[]>;
}) {
  const boundAction = uploadDocumentsAction.bind(null, investigationId);
  const [state, formAction] = useActionState(boundAction, initial);

  const [purpose, setPurpose] = useState<DocPurpose>("analysis");
  const [docType, setDocType] = useState<string>("");
  const [fileNames, setFileNames] = useState<string[]>([]);

  const options = useMemo(
    () => docTypesByPurpose[purpose],
    [docTypesByPurpose, purpose],
  );

  useEffect(() => {
    // Al cambiar de purpose, resetear docType (las opciones cambian).
    setDocType("");
  }, [purpose]);

  useEffect(() => {
    if (!state.ok && state.message && !state.errors) {
      toast.error(state.message);
    }
    if (state.failed && state.failed.length) {
      toast.error(
        `Algunos archivos fallaron: ${state.failed
          .map((f) => f.name)
          .join(", ")}`,
      );
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>¿Qué tipo de documento estás subiendo?</CardTitle>
          <CardDescription>
            Los documentos de <b>contexto</b> enmarcan la investigación (brief,
            research previa, objetivos de negocio) — van al system prompt y no
            se analizan como data. Los documentos de <b>análisis</b> son la
            data cruda (transcripciones, notas, artefactos de workshop) — se
            procesan con OCR y extracción.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["context", "analysis"] as DocPurpose[]).map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => setPurpose(p)}
                className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${
                  purpose === p
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                }`}
              >
                <div className="font-medium">
                  {p === "context" ? "Contexto" : "Análisis"}
                </div>
                <div className="mt-1 text-xs opacity-80">
                  {p === "context"
                    ? "Enmarcar la investigación"
                    : "Data cruda para procesar"}
                </div>
              </button>
            ))}
          </div>
          <input type="hidden" name="purpose" value={purpose} />

          <div className="space-y-2">
            <Label htmlFor="doc-type">Tipo de documento</Label>
            <Select
              value={docType || undefined}
              onValueChange={(v) => setDocType(v ?? "")}
              name="docType"
            >
              <SelectTrigger id="doc-type" className="w-full">
                <SelectValue placeholder="Elegí el tipo" />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={state.errors?.docType} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas (opcional, se aplica a todos)</Label>
            <Textarea
              id="notes"
              name="notes"
              rows={2}
              placeholder="Ej: Entrevistas con early adopters, cohort septiembre"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Archivos</CardTitle>
          <CardDescription>
            PDF, JPG, PNG, WEBP, HEIC. Los HEIC se convierten automáticamente
            a JPEG al subir.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            id="files"
            name="files"
            type="file"
            multiple
            accept={ACCEPT}
            onChange={(e) =>
              setFileNames(Array.from(e.target.files ?? []).map((f) => f.name))
            }
            className="block w-full cursor-pointer file:mr-4 file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-zinc-700 dark:file:bg-zinc-100 dark:file:text-zinc-900 dark:hover:file:bg-zinc-300"
          />
          {fileNames.length > 0 && (
            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-1 font-medium">
                {fileNames.length} archivo(s) seleccionado(s):
              </p>
              <ul className="space-y-0.5 text-zinc-600 dark:text-zinc-400">
                {fileNames.slice(0, 12).map((n, i) => (
                  <li key={i} className="truncate">
                    · {n}
                  </li>
                ))}
                {fileNames.length > 12 ? (
                  <li>· …y {fileNames.length - 12} más</li>
                ) : null}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Research type: <span className="font-medium">{researchType}</span>.
          Todos los archivos tomarán el tipo elegido arriba.
        </p>
        <SubmitButton count={fileNames.length} />
      </div>
    </form>
  );
}
