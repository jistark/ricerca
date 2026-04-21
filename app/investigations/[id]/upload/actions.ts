"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getInvestigation } from "@/lib/data/investigations";
import {
  createDocument,
  deleteDocument,
  getDocument,
} from "@/lib/data/documents";
import { getDocTypes } from "@/lib/document-types";
import { uploadMetadataSchema } from "@/lib/validation/document";
import { putPrivate, deleteBlob } from "@/lib/storage/blob";
import { heicToJpeg, isHeic, replaceExt } from "@/lib/normalize";
import type { DocPurpose } from "@/lib/db/schema";

export type UploadState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  createdCount?: number;
  failed?: { name: string; reason: string }[];
};

// Límite POR ARCHIVO (se aplica DESPUÉS de bufferear — file.size miente).
// bodySizeLimit en next.config (100MB) es la línea de defensa anterior.
const MAX_FILE_BYTES = 90 * 1024 * 1024;

function safeExt(name: string, mime: string): string {
  const byName = name.split(".").pop()?.toLowerCase();
  if (byName && /^[a-z0-9]{1,6}$/.test(byName)) return byName;
  const byMime = mime.split("/").pop()?.toLowerCase();
  if (byMime && /^[a-z0-9]{1,6}$/.test(byMime)) return byMime;
  return "bin";
}

export async function uploadDocumentsAction(
  investigationId: string,
  _prev: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const inv = await getInvestigation(investigationId);
  if (!inv) {
    return { ok: false, message: "Investigación no encontrada." };
  }

  const purpose = (formData.get("purpose") as string) ?? "";
  const docType = (formData.get("docType") as string) ?? "";
  const notes = (formData.get("notes") as string) ?? "";

  const parsed = uploadMetadataSchema.safeParse({
    purpose,
    docType,
    notes: notes || undefined,
  });
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors;
    return {
      ok: false,
      errors: Object.fromEntries(
        Object.entries(flat).filter(([, v]) => v && v.length),
      ) as Record<string, string[]>,
      message: "Revisá el tipo de documento y el propósito.",
    };
  }

  const allowedTypes = getDocTypes(parsed.data.purpose, inv.researchType).map(
    (t) => t.value,
  );
  if (!allowedTypes.includes(parsed.data.docType)) {
    return {
      ok: false,
      errors: { docType: ["El tipo elegido no aplica a este research type."] },
    };
  }

  const files = formData.getAll("files") as File[];
  if (!files.length || !files.some((f) => f.size > 0)) {
    return {
      ok: false,
      message: "Subí al menos un archivo.",
    };
  }

  const createdIds: string[] = [];
  const failed: { name: string; reason: string }[] = [];

  for (const file of files) {
    if (file.size === 0) continue;
    const filenameOriginal = file.name || "sin-nombre";
    try {
      let bytes: Buffer = Buffer.from(await file.arrayBuffer());

      // El tamaño real (post-buffer) — el reportado por el browser es untrusted.
      if (bytes.length > MAX_FILE_BYTES) {
        failed.push({
          name: filenameOriginal,
          reason: `Excede ${Math.round(MAX_FILE_BYTES / 1024 / 1024)}MB (tamaño real ${Math.round(bytes.length / 1024 / 1024)}MB).`,
        });
        continue;
      }

      let contentType = file.type || "application/octet-stream";
      let filename = filenameOriginal;

      if (isHeic(contentType, filename)) {
        bytes = await heicToJpeg(bytes);
        // Post-conversion también — el JPEG puede ser sorpresivamente grande.
        if (bytes.length > MAX_FILE_BYTES) {
          failed.push({
            name: filenameOriginal,
            reason: `Tras convertir HEIC→JPG excede ${Math.round(MAX_FILE_BYTES / 1024 / 1024)}MB.`,
          });
          continue;
        }
        contentType = "image/jpeg";
        filename = replaceExt(filename, "jpg");
      }

      const ext = safeExt(filename, contentType);
      const id = randomUUID();
      const pathname = `investigations/${investigationId}/${id}.${ext}`;

      const blob = await putPrivate(pathname, bytes, contentType);

      const docPurpose: DocPurpose = parsed.data.purpose;
      const created = await createDocument({
        id,
        investigationId,
        purpose: docPurpose,
        docType: parsed.data.docType,
        docMetadata: parsed.data.notes ? { notes: parsed.data.notes } : null,
        originalFilename: filename,
        mimeType: contentType,
        blobUrl: blob.url,
        blobPathname: pathname,
        status: "pending",
      });
      createdIds.push(created.id);
    } catch (err) {
      console.error("[uploadDocumentsAction]", filenameOriginal, err);
      failed.push({
        name: filenameOriginal,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (createdIds.length === 0) {
    return {
      ok: false,
      message: "No se pudo subir ningún archivo.",
      failed,
    };
  }

  revalidatePath(`/investigations/${investigationId}`);
  redirect(`/investigations/${investigationId}`);
}

export async function deleteDocumentAction(
  investigationId: string,
  documentId: string,
): Promise<void> {
  const doc = await getDocument(documentId);
  if (!doc || doc.investigationId !== investigationId) return;

  try {
    await deleteBlob(doc.blobUrl);
  } catch (err) {
    console.warn("[deleteDocumentAction] blob delete failed", err);
  }
  await deleteDocument(documentId);
  revalidatePath(`/investigations/${investigationId}`);
}
