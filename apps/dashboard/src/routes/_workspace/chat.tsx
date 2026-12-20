import { Textarea } from "@papersearch/ui";
import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

import { m } from "../../paraglide/messages";

export const Route = createFileRoute("/_workspace/chat")({
  staticData: { section: "chat" },
  component: () => <Chat />,
});

export function Chat({ question }: { question?: string }) {
  return (
    <section className="text-sub flex min-h-[40vh] flex-1 flex-col items-center justify-center gap-[10px] p-8 text-center [&>svg]:size-[35px]">
      {question && (
        <div className="bg-hover text-ink self-end rounded-2xl p-4">
          {question}
        </div>
      )}
      <MessageCircle />
      <p>{m["chat.disabled"]()}</p>
      <Textarea
        aria-label={m["chat.ask"]()}
        className="border-line bg-bg mt-[60px] h-[116px] w-full resize-none rounded-[18px] border p-[18px]"
        disabled
        placeholder={m["chat.ask"]()}
      />
    </section>
  );
}
