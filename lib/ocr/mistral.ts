import "server-only";
import { Mistral } from "@mistralai/mistralai";
import { requireEnv } from "@/lib/env";

const MODEL = "mistral-ocr-latest";
const COST_PER_PAGE_USD = 0.001;

let _client: Mistral | null = null;
function getClient(): Mistral {
  if (!_client) {
    _client = new Mistral({ apiKey: requireEnv("MISTRAL_API_KEY") });
  }
  return _client;
}

export type OcrResult = {
  markdown: string;
  pageCount: number;
  provider: "mistral";
  model: string;
  costUsd: number;
  metadata: {
    model: string;
    usageInfo?: unknown;
    pages?: { index: number; hasContent: boolean }[];
  };
};

/**
 * Ejecuta OCR sobre un documento. Sube el archivo a Mistral Files, pide una
 * signed URL y llama al endpoint OCR. Limpia el archivo después.
 */
export async function ocrBytes(opts: {
  bytes: Buffer;
  filename: string;
}): Promise<OcrResult> {
  const c = getClient();

  const uploaded = await c.files.upload({
    file: { fileName: opts.filename, content: opts.bytes },
    purpose: "ocr",
  });

  try {
    const signed = await c.files.getSignedUrl({ fileId: uploaded.id });

    const response = await c.ocr.process({
      model: MODEL,
      document: { type: "document_url", documentUrl: signed.url },
      includeImageBase64: false,
    });

    const pages = response.pages ?? [];
    const markdown = pages
      .map((p) => (p.markdown ?? "").trim())
      .filter(Boolean)
      .join("\n\n---\n\n");

    const usageInfo = (response as { usageInfo?: { pagesProcessed?: number } })
      .usageInfo;
    const pageCount = usageInfo?.pagesProcessed ?? pages.length;

    return {
      markdown,
      pageCount,
      provider: "mistral",
      model: response.model ?? MODEL,
      costUsd: pageCount * COST_PER_PAGE_USD,
      metadata: {
        model: response.model ?? MODEL,
        usageInfo,
        pages: pages.map((p) => ({
          index: p.index ?? 0,
          hasContent: Boolean(p.markdown && p.markdown.trim()),
        })),
      },
    };
  } finally {
    // Cleanup best-effort
    try {
      await c.files.delete({ fileId: uploaded.id });
    } catch (err) {
      console.warn(
        "[ocr.mistral] no se pudo eliminar el file remoto",
        uploaded.id,
        err,
      );
    }
  }
}
