import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, documents } from "@/lib/db";
import type { DocPurpose, NewDocument } from "@/lib/db/schema";

export async function createDocument(row: NewDocument) {
  const [created] = await db.insert(documents).values(row).returning();
  return created;
}

export async function listDocumentsByInvestigation(
  investigationId: string,
  purpose?: DocPurpose,
) {
  const clauses = [eq(documents.investigationId, investigationId)];
  if (purpose) clauses.push(eq(documents.purpose, purpose));
  return db
    .select()
    .from(documents)
    .where(and(...clauses))
    .orderBy(desc(documents.createdAt));
}

export async function getDocument(id: string) {
  const [row] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);
  return row ?? null;
}

export async function deleteDocument(id: string) {
  const [row] = await db
    .delete(documents)
    .where(eq(documents.id, id))
    .returning();
  return row;
}

export async function totalOcrCostUsd(investigationId: string): Promise<number> {
  const rows = await db
    .select({
      total: sql<string>`coalesce(sum(${documents.ocrCostUsd}), 0)`,
    })
    .from(documents)
    .where(eq(documents.investigationId, investigationId));
  return Number(rows[0]?.total ?? 0);
}

export async function totalExtractionCostUsd(
  investigationId: string,
): Promise<number> {
  const rows = await db
    .select({
      total: sql<string>`coalesce(sum(${documents.extractionCostUsd}), 0)`,
    })
    .from(documents)
    .where(eq(documents.investigationId, investigationId));
  return Number(rows[0]?.total ?? 0);
}
