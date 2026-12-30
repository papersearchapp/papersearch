import { Button, Textarea } from "@pilot/ui";
import { ArrowUp, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import type { Space } from "../sidebar/use-documents";
import type { Part, Token } from "./prompt-parts";
import { PromptParts } from "./prompt-parts";
import type { Choice, PickerMode, Reference } from "./reference-picker";
import { ReferencePicker } from "./reference-picker";
import { useAttachments } from "./use-attachments";

export function Composer({
  space,
  chats,
  onSend,
}: {
  space: Space;
  chats: Reference[];
  onSend: (parts: Part[]) => void;
}) {
  const composer = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [parts, setParts] = useState<Part[]>([{ text: "" }]);
  const [selecting, setSelecting] = useState<PickerMode | null>(null);
  const [start, setStart] = useState(0);
  const [active, setActive] = useState(0);
  const listId = useId();
  const controls = useRef<((key: string) => void) | null>(null);

  useEffect(() => {
    if (!selecting) {
      return;
    }
    function dismiss(event: Event) {
      if (
        event.target instanceof Node &&
        !composer.current?.contains(event.target)
      ) {
        setSelecting(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        setSelecting(null);
        input.current?.focus();
      }
    }

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [selecting]);

  const { uploading, error, setError, picker, attach } = useAttachments(
    space,
    input,
    insert
  );
  const draft = parts.at(-1)?.text ?? "";
  const ready = !uploading && (parts.length > 1 || !!draft.trim());

  function update(text: string) {
    setParts((current) => [...current.slice(0, -1), { text }]);
  }

  function insert(tokens: Token[]) {
    setParts((current) => [
      ...current.slice(0, -1),
      ...tokens.map((token, index) => ({
        text: index === 0 ? (current.at(-1)?.text ?? "") : "",
        token,
      })),
      { text: "" },
    ]);
    setSelecting(null);
    requestAnimationFrame(() => input.current?.focus());
  }

  function closePicker() {
    setSelecting(null);
    input.current?.focus();
  }

  function pick(item: Choice) {
    setError("");
    update(draft.slice(0, start));
    setActive(0);
    if (selecting === "sources") {
      if (item.id === "files") {
        closePicker();
        picker.current?.click();
        return;
      }

      if (item.id === "document" || item.id === "chat") {
        setSelecting(item.id);
        input.current?.focus();
        return;
      }
    }

    insert([
      {
        id: crypto.randomUUID(),
        name: item.name,
        icon: item.icon,
        referenceId: item.id,
      },
    ]);
  }

  function remove(index: number) {
    setParts((current) =>
      current.flatMap((part, i) => {
        if (i === index) {
          return [];
        }
        if (i === index + 1) {
          return [{ ...part, text: current[index].text + part.text }];
        }
        return [part];
      })
    );
    input.current?.focus();
  }

  function send() {
    if (!ready) {
      return;
    }

    setSelecting(null);
    onSend(parts);
    setParts([{ text: "" }]);
    setError("");
    input.current?.focus();
  }

  return (
    <form
      className="bg-surface border-line focus-within:border-brand focus-within:ring-brand/15 relative rounded-3xl border p-3 shadow-sm focus-within:ring-2"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      ref={composer}
    >
      <input
        disabled={uploading}
        hidden
        multiple
        onChange={(event) => {
          attach(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
        ref={picker}
        type="file"
      />
      {selecting && (
        <div className="border-line bg-surface absolute inset-x-0 bottom-full z-30 mb-2 flex max-h-[min(24rem,50dvh)] flex-col overflow-hidden rounded-2xl border p-1 shadow-lg">
          <ReferencePicker
            active={active}
            chats={chats}
            controls={controls}
            key={selecting}
            listId={listId}
            mode={selecting}
            onPick={pick}
            query={draft.slice(start).replace(/^\//u, "")}
            setActive={setActive}
            space={space}
          />
        </div>
      )}
      {error && (
        <p className="text-error-text p-2 text-sm" role="alert">
          {error}
        </p>
      )}
      {uploading && (
        <p className="text-sub p-2 text-sm" role="status">
          {m["chat.uploading"]()}
        </p>
      )}
      <div className="flex max-h-[30dvh] min-h-14 flex-wrap content-start items-center gap-1 overflow-auto p-2">
        <PromptParts
          parts={parts}
          remove={remove}
          send={send}
          setParts={setParts}
        />
        <Textarea
          aria-activedescendant={selecting ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-controls={selecting ? listId : undefined}
          aria-label={m["chat.placeholder"]()}
          className="placeholder:text-sub block field-sizing-content max-h-[25dvh] min-h-7 w-auto min-w-8 flex-1 resize-none border-0 bg-transparent p-0 leading-7 shadow-none outline-none"
          onChange={(event) => {
            const value = event.currentTarget.value;
            update(value);
            setActive(0);

            if (
              event.nativeEvent instanceof InputEvent &&
              event.nativeEvent.isComposing
            ) {
              return;
            }

            const match = /(?:^|\s)\/[^\s/]*$/u.test(value);
            if (match && event.currentTarget.selectionStart === value.length) {
              const offset = value.lastIndexOf("/");
              setError("");
              setStart(offset);
              setSelecting("sources");
              return;
            }

            if (
              selecting &&
              (value.length < start ||
                /\s/u.test(value.slice(start)) ||
                (draft[start] === "/" && value[start] !== "/"))
            ) {
              setSelecting(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) {
              return;
            }
            if (
              selecting &&
              !event.shiftKey &&
              ["ArrowDown", "ArrowUp", "Enter"].includes(event.key)
            ) {
              event.preventDefault();
              controls.current?.(event.key);
              return;
            }

            if (
              selecting &&
              event.key === "Backspace" &&
              draft.length === start
            ) {
              event.preventDefault();
              closePicker();
              return;
            }
            if (event.key === "Backspace" && !draft && parts.length > 1) {
              event.preventDefault();
              remove(parts.length - 2);
            }
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
          placeholder={parts.length === 1 ? m["chat.placeholder"]() : ""}
          readOnly={uploading}
          ref={input}
          rows={1}
          value={draft}
        />
      </div>
      <div className="flex items-center justify-between">
        <Button
          aria-expanded={!!selecting}
          aria-label={selecting ? m["chat.close"]() : m["chat.attach"]()}
          className="aria-expanded:bg-hover rounded-full"
          disabled={uploading}
          onClick={() => {
            if (selecting) {
              closePicker();
              return;
            }
            setStart(draft.length);
            setActive(0);
            input.current?.focus();
            input.current?.setSelectionRange(draft.length, draft.length);
            setSelecting("sources");
          }}
          size="icon"
        >
          {selecting ? <X size={14} strokeWidth={2.5} /> : <Plus size={19} />}
        </Button>
        <Button
          aria-label={m["chat.send"]()}
          className="bg-brand disabled:bg-hover disabled:text-sub focus-visible:outline-ink ml-auto grid size-9 place-items-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-offset-2"
          disabled={!ready}
          size="icon"
          type="submit"
          variant="accent"
        >
          <ArrowUp size={19} />
        </Button>
      </div>
    </form>
  );
}
