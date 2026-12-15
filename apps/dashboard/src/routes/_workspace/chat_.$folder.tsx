import { createFileRoute } from "@tanstack/react-router";
import { folders } from "../../library/examples";
import { Chat } from "./chat";
export const Route = createFileRoute("/_workspace/chat_/$folder")({
  staticData: { section: "chat" },
  component: function FolderChat() {
    const { folder } = Route.useParams();
    return <Chat question={folders[Number(folder)]?.chat()} />;
  },
});
