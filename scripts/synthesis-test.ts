import { eq } from "drizzle-orm";
import { db, investigations } from "@/lib/db";
import { synthesizeInvestigation } from "@/lib/ai/synthesize";

async function main() {
  const [inv] = await db.select().from(investigations).limit(1);
  if (!inv) throw new Error("No hay investigaciones");

  console.log("[synth-test] investigación:", inv.name, "id:", inv.id);
  console.log("[synth-test] ejecutando síntesis...");
  const t0 = Date.now();
  await synthesizeInvestigation(inv.id);
  const ms = Date.now() - t0;

  const [after] = await db.select().from(investigations).where(eq(investigations.id, inv.id));
  console.log("[synth-test] prompt version:", after.synthesisPromptVersion);
  console.log("[synth-test] model:", after.synthesisModel);
  console.log("[synth-test] tokens in/out/thinking:", {
    in: after.synthesisTokensIn,
    out: after.synthesisTokensOut,
    thinking: after.synthesisTokensThinking,
  });
  console.log("[synth-test] cost USD:", after.synthesisCostUsd);
  console.log("[synth-test] tiempo:", ms + "ms");
  console.log("---");
  console.log(after.synthesisMd);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
