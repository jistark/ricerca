CREATE TYPE "public"."doc_purpose" AS ENUM('context', 'analysis');--> statement-breakpoint
CREATE TYPE "public"."doc_status" AS ENUM('pending', 'ocr_running', 'ocr_done', 'extract_running', 'extract_done', 'error');--> statement-breakpoint
CREATE TYPE "public"."research_type" AS ENUM('interviews', 'workshop', 'usability_test', 'field_research', 'focus_group', 'diary_study', 'survey_open', 'feedback_analysis', 'other');--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"investigation_id" uuid NOT NULL,
	"purpose" "doc_purpose" NOT NULL,
	"doc_type" text NOT NULL,
	"doc_metadata" jsonb,
	"original_filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"blob_url" text NOT NULL,
	"blob_pathname" text NOT NULL,
	"page_count" integer,
	"status" "doc_status" DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"ocr_markdown" text,
	"ocr_metadata" jsonb,
	"ocr_provider" text,
	"ocr_cost_usd" numeric(10, 6),
	"extraction_md" text,
	"extraction_json" jsonb,
	"extraction_prompt_version" text,
	"extraction_model" text,
	"extraction_tokens_in" integer,
	"extraction_tokens_out" integer,
	"extraction_tokens_thinking" integer,
	"extraction_cost_usd" numeric(10, 6),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "investigations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"research_type" "research_type" NOT NULL,
	"instance_details" jsonb,
	"objectives_md" text,
	"as_is_md" text,
	"synthesis_md" text,
	"synthesis_json" jsonb,
	"synthesis_updated_at" timestamp with time zone,
	"synthesis_prompt_version" text,
	"synthesis_model" text,
	"synthesis_tokens_in" integer,
	"synthesis_tokens_out" integer,
	"synthesis_tokens_thinking" integer,
	"synthesis_cost_usd" numeric(10, 6),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_investigation_id_investigations_id_fk" FOREIGN KEY ("investigation_id") REFERENCES "public"."investigations"("id") ON DELETE cascade ON UPDATE no action;