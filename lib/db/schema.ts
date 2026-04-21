import { relations } from "drizzle-orm";
import {
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// --- Enums ----------------------------------------------------------------

export const researchTypeEnum = pgEnum("research_type", [
  "interviews",
  "workshop",
  "usability_test",
  "field_research",
  "focus_group",
  "diary_study",
  "survey_open",
  "feedback_analysis",
  "other",
]);

export const docPurposeEnum = pgEnum("doc_purpose", ["context", "analysis"]);

export const docStatusEnum = pgEnum("doc_status", [
  "pending",
  "ocr_running",
  "ocr_done",
  "extract_running",
  "extract_done",
  "error",
]);

// --- investigations -------------------------------------------------------

export const investigations = pgTable("investigations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  researchType: researchTypeEnum("research_type").notNull(),
  instanceDetails: jsonb("instance_details").$type<Record<string, unknown>>(),
  objectivesMd: text("objectives_md"),
  asIsMd: text("as_is_md"),

  // synthesis output + run metadata (versionado para reproducibilidad)
  synthesisMd: text("synthesis_md"),
  synthesisJson: jsonb("synthesis_json").$type<Record<string, unknown>>(),
  synthesisUpdatedAt: timestamp("synthesis_updated_at", { withTimezone: true }),
  synthesisPromptVersion: text("synthesis_prompt_version"),
  synthesisModel: text("synthesis_model"),
  synthesisTokensIn: integer("synthesis_tokens_in"),
  synthesisTokensOut: integer("synthesis_tokens_out"),
  synthesisTokensThinking: integer("synthesis_tokens_thinking"),
  synthesisCostUsd: numeric("synthesis_cost_usd", {
    precision: 10,
    scale: 6,
  }),
  // Lock para prevenir double-fire de síntesis (concurrency guard).
  // Se setea en el claim y se limpia en el finally del after().
  synthesisStartedAt: timestamp("synthesis_started_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// --- documents ------------------------------------------------------------

export const documents = pgTable("documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  investigationId: uuid("investigation_id")
    .notNull()
    .references(() => investigations.id, { onDelete: "cascade" }),

  purpose: docPurposeEnum("purpose").notNull(),
  docType: text("doc_type").notNull(),
  docMetadata: jsonb("doc_metadata").$type<Record<string, unknown>>(),

  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull(),
  blobUrl: text("blob_url").notNull(),
  blobPathname: text("blob_pathname").notNull(),
  pageCount: integer("page_count"),

  status: docStatusEnum("status").notNull().default("pending"),
  statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  errorMessage: text("error_message"),

  // OCR output + run metadata
  ocrMarkdown: text("ocr_markdown"),
  ocrMetadata: jsonb("ocr_metadata").$type<Record<string, unknown>>(),
  ocrProvider: text("ocr_provider"),
  ocrCostUsd: numeric("ocr_cost_usd", { precision: 10, scale: 6 }),

  // per-doc extraction output + run metadata (null si purpose=context)
  extractionMd: text("extraction_md"),
  extractionJson: jsonb("extraction_json").$type<Record<string, unknown>>(),
  extractionPromptVersion: text("extraction_prompt_version"),
  extractionModel: text("extraction_model"),
  extractionTokensIn: integer("extraction_tokens_in"),
  extractionTokensOut: integer("extraction_tokens_out"),
  extractionTokensThinking: integer("extraction_tokens_thinking"),
  extractionCostUsd: numeric("extraction_cost_usd", {
    precision: 10,
    scale: 6,
  }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

// --- relations ------------------------------------------------------------

export const investigationsRelations = relations(investigations, ({ many }) => ({
  documents: many(documents),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  investigation: one(investigations, {
    fields: [documents.investigationId],
    references: [investigations.id],
  }),
}));

// --- inferred types -------------------------------------------------------

export type Investigation = typeof investigations.$inferSelect;
export type NewInvestigation = typeof investigations.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;

export type ResearchType = (typeof researchTypeEnum.enumValues)[number];
export type DocPurpose = (typeof docPurposeEnum.enumValues)[number];
export type DocStatus = (typeof docStatusEnum.enumValues)[number];
