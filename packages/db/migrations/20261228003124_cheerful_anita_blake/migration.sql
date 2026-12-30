CREATE TABLE "chat" (
	"id" text PRIMARY KEY,
	"userId" text NOT NULL,
	"spaceId" text NOT NULL,
	"title" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chatTurn" (
	"chatId" text,
	"position" integer,
	"message" text NOT NULL,
	"reply" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chatTurn_pkey" PRIMARY KEY("chatId","position")
);
--> statement-breakpoint
CREATE INDEX "chat_userId_spaceId_index" ON "chat" ("userId","spaceId");--> statement-breakpoint
ALTER TABLE "chat" ADD CONSTRAINT "chat_userId_spaceId_member_userId_spaceId_fkey" FOREIGN KEY ("userId","spaceId") REFERENCES "member"("userId","spaceId") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chatTurn" ADD CONSTRAINT "chatTurn_chatId_chat_id_fkey" FOREIGN KEY ("chatId") REFERENCES "chat"("id") ON DELETE CASCADE;