import { Textarea } from "@pilot/ui";
import { X } from "lucide-react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { m } from "@/paraglide/messages";
import type { Reference } from "./reference-picker";

export interface Token extends Reference {
  icon: ReactNode;
  referenceId?: string;
}

export interface Part {
  text: string;
  token?: Token;
}

export function ReferenceChip({ token }: { token: Token }) {
  return (
    <span className="bg-brand/10 text-ink inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 align-middle text-[13.5px] font-medium">
      <span aria-hidden="true" className="text-brand shrink-0">
        {token.icon}
      </span>
      <span className="truncate">{token.name}</span>
    </span>
  );
}

export function PromptParts({
  parts,
  setParts,
  remove,
  send,
}: {
  parts: Part[];
  setParts: Dispatch<SetStateAction<Part[]>>;
  remove: (index: number) => void;
  send: () => void;
}) {
  return parts.map(
    (part, index) =>
      part.token && (
        <span className="contents" key={part.token.id}>
          <Textarea
            aria-label={m["chat.placeholder"]()}
            className="block field-sizing-content min-h-7 w-auto max-w-full min-w-1 resize-none border-0 bg-transparent p-0 leading-7 shadow-none outline-none"
            onChange={(event) => {
              const text = event.currentTarget.value;

              setParts((current) =>
                current.map((segment, i) =>
                  i === index ? { ...segment, text } : segment
                )
              );
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) {
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            rows={1}
            value={part.text}
          />
          <button
            aria-label={`${m["chat.remove"]()} ${part.token.name}`}
            className="group focus-visible:outline-brand relative max-w-full rounded-lg"
            onClick={() => remove(index)}
            type="button"
          >
            {<ReferenceChip token={part.token} />}
            <X
              className="bg-ink text-surface ring-surface absolute -top-1 -right-1 size-4 rounded-full p-[3px] opacity-90 ring-2 group-hover:opacity-100 group-focus-visible:opacity-100"
              size={10}
              strokeWidth={3}
            />
          </button>
        </span>
      )
  );
}
