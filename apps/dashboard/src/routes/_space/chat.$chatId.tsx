import { createFileRoute } from "@tanstack/react-router";
import { ChatPage } from "@/components/workspace/chat/page";

export const Route = createFileRoute("/_space/chat/$chatId")({
  component: ChatPage,
});
