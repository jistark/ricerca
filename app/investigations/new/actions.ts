"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createInvestigationSchema } from "@/lib/validation/investigation";
import { createInvestigation } from "@/lib/data/investigations";

export type ActionState = {
  ok: boolean;
  errors?: Record<string, string[]>;
  message?: string;
  values?: Record<string, string>;
};

function pickValues(fd: FormData): Record<string, string> {
  return {
    name: (fd.get("name") as string) ?? "",
    description: (fd.get("description") as string) ?? "",
    researchType: (fd.get("researchType") as string) ?? "",
    "instanceDetails.name": (fd.get("instanceDetails.name") as string) ?? "",
    "instanceDetails.date": (fd.get("instanceDetails.date") as string) ?? "",
    "instanceDetails.notes": (fd.get("instanceDetails.notes") as string) ?? "",
    objectivesMd: (fd.get("objectivesMd") as string) ?? "",
    asIsMd: (fd.get("asIsMd") as string) ?? "",
  };
}

export async function createInvestigationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = pickValues(formData);

  const instance = {
    name: raw["instanceDetails.name"] || undefined,
    date: raw["instanceDetails.date"] || undefined,
    notes: raw["instanceDetails.notes"] || undefined,
  };
  const instanceHasAny = Object.values(instance).some(Boolean);

  const parsed = createInvestigationSchema.safeParse({
    name: raw.name,
    description: raw.description || undefined,
    researchType: raw.researchType,
    instanceDetails: instanceHasAny ? instance : undefined,
    objectivesMd: raw.objectivesMd,
    asIsMd: raw.asIsMd || undefined,
  });

  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors;
    return {
      ok: false,
      errors: Object.fromEntries(
        Object.entries(flat).filter(([, v]) => v && v.length),
      ) as Record<string, string[]>,
      message: "Revisá los campos marcados.",
      values: raw,
    };
  }

  let created;
  try {
    created = await createInvestigation(parsed.data);
  } catch (err) {
    console.error("[createInvestigationAction] insert failed", err);
    return {
      ok: false,
      message:
        "No se pudo crear la investigación. Revisá los logs del servidor.",
      values: raw,
    };
  }

  revalidatePath("/investigations");
  redirect(`/investigations/${created.id}`);
}
