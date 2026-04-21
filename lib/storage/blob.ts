import "server-only";
import { del, get, put } from "@vercel/blob";
import { requireEnv } from "@/lib/env";

function token() {
  return requireEnv("BLOB_READ_WRITE_TOKEN");
}

export type BlobBody = Buffer | Blob | File | ReadableStream<Uint8Array>;

export async function putPrivate(
  pathname: string,
  body: BlobBody,
  contentType?: string,
) {
  return put(pathname, body, {
    access: "private",
    addRandomSuffix: false,
    contentType,
    token: token(),
  });
}

export async function deleteBlob(url: string) {
  await del(url, { token: token() });
}

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function fetchPrivateBytes(urlOrPathname: string): Promise<Buffer> {
  const result = await get(urlOrPathname, {
    access: "private",
    token: token(),
  });
  if (!result || result.statusCode !== 200) {
    throw new Error(
      `Blob fetch failed (${result?.statusCode ?? "no response"}): ${urlOrPathname}`,
    );
  }
  return streamToBuffer(result.stream);
}
