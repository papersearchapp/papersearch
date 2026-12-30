CREATE TABLE "document" (
	"id" text PRIMARY KEY,
	"spaceId" text NOT NULL,
	"rawFileUrl" text NOT NULL,
	"title" text NOT NULL,
	"text" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member" (
	"userId" text,
	"spaceId" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "member_pkey" PRIMARY KEY("userId","spaceId")
);
--> statement-breakpoint
CREATE TABLE "space" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "document_spaceId_index" ON "document" ("spaceId");--> statement-breakpoint
CREATE INDEX "member_spaceId_index" ON "member" ("spaceId");--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_spaceId_space_id_fkey" FOREIGN KEY ("spaceId") REFERENCES "space"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_userId_user_id_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_spaceId_space_id_fkey" FOREIGN KEY ("spaceId") REFERENCES "space"("id") ON DELETE CASCADE;