import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, investigations, documents } from "@/lib/db";
import type { CreateInvestigationInput } from "@/lib/validation/investigation";

export async function listInvestigations() {
  return db
    .select()
    .from(investigations)
    .orderBy(desc(investigations.updatedAt));
}

export async function getInvestigation(id: string) {
  const [row] = await db
    .select()
    .from(investigations)
    .where(eq(investigations.id, id))
    .limit(1);
  return row ?? null;
}

export async function getInvestigationWithDocs(id: string) {
  const inv = await getInvestigation(id);
  if (!inv) return null;
  const docs = await db
    .select()
    .from(documents)
    .where(eq(documents.investigationId, id))
    .orderBy(desc(documents.createdAt));
  return { ...inv, documents: docs };
}

export async function createInvestigation(input: CreateInvestigationInput) {
  const [row] = await db
    .insert(investigations)
    .values({
      name: input.name,
      description: input.description || null,
      researchType: input.researchType,
      instanceDetails: input.instanceDetails ?? null,
      objectivesMd: input.objectivesMd,
      asIsMd: input.asIsMd || null,
    })
    .returning();
  return row;
}
