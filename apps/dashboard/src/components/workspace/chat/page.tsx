import { useParams } from "@tanstack/react-router";
import { useWorkspace } from "../workspace-context";
import { Chat } from ".";

export function ChatPage() {
  const { space, accountId } = useWorkspace();
  const { chatId } = useParams({ strict: false });

  return (
    <Chat accountId={accountId} chatId={chatId} key={chatId} space={space} />
  );
}
