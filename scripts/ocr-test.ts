import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db, investigations, documents } from "@/lib/db";
import { runOcrForDocument } from "@/lib/ocr/pipeline";

async function main() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN missing");

  const [inv] = await db.select().from(investigations).limit(1);
  if (!inv) throw new Error("No hay investigaciones");

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500">
  <rect width="100%" height="100%" fill="white"/>
  <text x="40" y="80" font-family="Arial" font-size="36" fill="black">
    Entrevista con Lucía — 2026-04-18
  </text>
  <text x="40" y="160" font-family="Arial" font-size="24" fill="black">
    "Me costó encontrar el botón para pagar. Estaba abajo"
  </text>
  <text x="40" y="210" font-family="Arial" font-size="24" fill="black">
    "de todo y pensé que la página no cargaba bien."
  </text>
  <text x="40" y="300" font-family="Arial" font-size="24" fill="black">
    Nota del entrevistador: visible frustración, tardó 2 min.
  </text>
  <text x="40" y="370" font-family="Arial" font-size="24" fill="black">
    Opportunity: subir el CTA above the fold.
  </text>
</svg>`;

  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  const id = randomUUID();
  const pathname = `investigations/${inv.id}/${id}.png`;
  const blob = await put(pathname, png, {
    access: "private",
    addRandomSuffix: false,
    contentType: "image/png",
    token,
  });

  const [doc] = await db
    .insert(documents)
    .values({
      id,
      investigationId: inv.id,
      purpose: "analysis",
      docType: "interview_transcript",
      docMetadata: { notes: "Test OCR — imagen sintética con texto legible" },
      originalFilename: "test-ocr-lucia.png",
      mimeType: "image/png",
      blobUrl: blob.url,
      blobPathname: pathname,
      status: "pending",
    })
    .returning();

  console.log("[ocr-test] doc creado:", doc.id);
  console.log("[ocr-test] ejecutando OCR...");
  const t0 = Date.now();
  await runOcrForDocument(doc.id);
  const ms = Date.now() - t0;

  const [after] = await db.select().from(documents).where(eq(documents.id, doc.id));
  console.log("[ocr-test] status:", after.status);
  console.log("[ocr-test] pages:", after.pageCount);
  console.log("[ocr-test] cost:", after.ocrCostUsd);
  console.log("[ocr-test] tiempo:", ms + "ms");
  console.log("[ocr-test] markdown:");
  console.log(after.ocrMarkdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
