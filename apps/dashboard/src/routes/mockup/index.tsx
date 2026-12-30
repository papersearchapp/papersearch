import { createFileRoute } from "@tanstack/react-router";
import { ChatPage } from "@/components/workspace/chat/page";

export const Route = createFileRoute("/mockup/")({
  component: ChatPage,
});
