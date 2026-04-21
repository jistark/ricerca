import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

async function main() {
  const res = await db.execute(sql`
    update documents
    set status = 'ocr_done',
        error_message = null,
        status_updated_at = now()
    where ocr_markdown is not null
      and status in ('extract_running', 'error')
  `);
  console.log("docs reset:", res.rowCount);

  const synthRes = await db.execute(sql`
    update investigations
    set synthesis_started_at = null
    where synthesis_started_at is not null
  `);
  console.log("synthesis locks cleared:", synthRes.rowCount);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
