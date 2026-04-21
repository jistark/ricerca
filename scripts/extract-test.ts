import { desc, eq } from "drizzle-orm";
import { db, documents } from "@/lib/db";
import { extractFromDocument } from "@/lib/ai/extract";

async function main() {
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.status, "ocr_done"))
    .orderBy(desc(documents.processedAt))
    .limit(1);
  if (!doc) {
    console.error("No hay doc con status=ocr_done. Corré ocr-test.ts primero.");
    process.exit(1);
  }

  console.log("[extract-test] doc:", doc.originalFilename, "id:", doc.id);
  console.log("[extract-test] ejecutando extracción...");
  const t0 = Date.now();
  await extractFromDocument(doc.id);
  const ms = Date.now() - t0;

  const [after] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, doc.id));
  console.log("[extract-test] status:", after.status);
  console.log("[extract-test] prompt version:", after.extractionPromptVersion);
  console.log("[extract-test] model:", after.extractionModel);
  console.log("[extract-test] tokens in:", after.extractionTokensIn);
  console.log("[extract-test] tokens out:", after.extractionTokensOut);
  console.log("[extract-test] thinking tokens:", after.extractionTokensThinking);
  console.log("[extract-test] cost USD:", after.extractionCostUsd);
  console.log("[extract-test] tiempo:", ms + "ms");
  console.log("---");
  console.log(after.extractionMd);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
