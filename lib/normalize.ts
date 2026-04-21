import "server-only";

const HEIC_MIMES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

export function isHeic(mimeType: string, filename: string): boolean {
  if (HEIC_MIMES.has(mimeType.toLowerCase())) return true;
  return /\.(heic|heif)$/i.test(filename);
}

export async function heicToJpeg(input: Buffer): Promise<Buffer> {
  const heicConvert = (await import("heic-convert")).default;
  const output = (await heicConvert({
    buffer: input as unknown as ArrayBufferLike,
    format: "JPEG",
    quality: 0.9,
  })) as unknown as ArrayBuffer;
  return Buffer.from(output);
}

export function replaceExt(filename: string, newExt: string): string {
  return filename.replace(/\.[^./\\]+$/, "") + "." + newExt.replace(/^\./, "");
}
