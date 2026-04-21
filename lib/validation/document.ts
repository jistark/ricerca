import { z } from "zod";
import { docPurposeEnum } from "@/lib/db/schema";

export const uploadMetadataSchema = z.object({
  purpose: z.enum(docPurposeEnum.enumValues),
  docType: z.string().trim().min(1, "Elegí un tipo de documento."),
  notes: z.string().trim().max(2000).optional(),
});
