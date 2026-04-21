import { z } from "zod";
import { researchTypeEnum } from "@/lib/db/schema";

export const instanceDetailsSchema = z
  .object({
    name: z.string().trim().optional(),
    date: z.string().trim().optional(),
    notes: z.string().trim().optional(),
  })
  .optional();

export const createInvestigationSchema = z.object({
  name: z.string().trim().min(1, "Dale un nombre a la investigación.").max(200),
  description: z.string().trim().max(2000).optional(),
  researchType: z.enum(researchTypeEnum.enumValues, {
    message: "Elegí un tipo de research.",
  }),
  instanceDetails: instanceDetailsSchema,
  objectivesMd: z
    .string()
    .trim()
    .min(1, "Escribí al menos un objetivo — guía toda la síntesis.")
    .max(5000),
  asIsMd: z.string().trim().max(5000).optional(),
});

export type CreateInvestigationInput = z.infer<typeof createInvestigationSchema>;
