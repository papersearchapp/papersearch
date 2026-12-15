CREATE TYPE "public"."document_stage" AS ENUM('reading', 'indexing', 'classifying', 'saving');--> statement-breakpoint
CREATE TYPE "public"."document_status" AS ENUM('uploading', 'queued', 'running', 'ready', 'partial', 'failed', 'deleting');--> statement-breakpoint
CREATE TYPE "public"."retry_mode" AS ENUM('all', 'ocr', 'metadata', 'embeddings');--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "stage" SET DATA TYPE "public"."document_stage" USING "stage"::"public"."document_stage";--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "status" SET DATA TYPE "public"."document_status" USING "status"::"public"."document_status";--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "status" SET DEFAULT 'uploading'::"public"."document_status";--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "mode" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "mode" SET DATA TYPE "public"."retry_mode" USING "mode"::"public"."retry_mode";--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "mode" SET DEFAULT 'all'::"public"."retry_mode";
