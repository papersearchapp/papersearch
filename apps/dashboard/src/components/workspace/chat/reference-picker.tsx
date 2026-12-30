import { Button } from "@pilot/ui";
import { FileText, Globe, MessagesSquare, Paperclip } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import type { Space } from "../sidebar/use-documents";
import { useDocuments } from "../sidebar/use-documents";

export interface Reference {
  id: string;
  name: string;
}

export type PickerMode = "sources" | "document" | "chat";
export interface Choice extends Reference {
  description?: string;
  icon: ReactNode;
}

export function ReferencePicker({
  space,
  chats,
  mode,
  onPick,
  query,
  listId,
  controls,
  active,
  setActive,
}: {
  space: Space;
  chats: Reference[];
  mode: PickerMode;
  onPick: (item: Choice) => void;
  query: string;
  listId: string;
  active: number;
  setActive: (index: number) => void;
  controls: Ref<(key: string) => void>;
}) {
  const web = {
    id: "web",
    name: m["chat.web"](),
    description: `/web · ${m["chat.news"]()}`,
    icon: <Globe size={15} />,
  };
  const sources: Choice[] = [
    {
      id: "files",
      name: m["chat.photos"](),
      description: `/files · ${m["chat.upload"]()}`,
      icon: <Paperclip size={15} />,
    },
    {
      id: "document",
      name: m["chat.documents"](),
      description: "/document",
      icon: <FileText size={15} />,
    },
    {
      id: "chat",
      name: m["chat.chats"](),
      description: "/chat",
      icon: <MessagesSquare size={15} />,
    },
    web,
  ];

  const list = useRef<HTMLDivElement>(null);
  const [debouncedTerm, setSearch] = useState("");

  const term = query.trim().toLowerCase();
  const latest = mode === "document" && !term;
  const search = latest ? "" : debouncedTerm;
  const documents = useDocuments(space, search, mode === "document");
  const waiting =
    mode === "document" && (term !== search || documents.isPending);
  const title = {
    sources: m["chat.search"](),
    document: m["chat.documents"](),
    chat: m["chat.chats"](),
  }[mode];

  useEffect(() => {
    if (mode !== "document") {
      return;
    }
    if (!term) {
      setSearch("");
      return;
    }

    const timer = setTimeout(() => setSearch(term), 300);
    return () => clearTimeout(timer);
  }, [term, mode]);

  const entries = latest
    ? documents.data?.pages[0]?.items.slice(0, 8)
    : documents.data?.pages.flatMap((page) => page.items);

  const items: Choice[] =
    mode === "sources"
      ? sources.filter((item) =>
          [
            item.id,
            item.name,
            item.description,
            item.id === "document" ? "documents" : undefined,
          ].some((value) => value?.toLowerCase().includes(term))
        )
      : mode === "chat"
        ? chats
            .filter((item) => item.name.toLowerCase().includes(term))
            .map((item) => ({ ...item, icon: <MessagesSquare size={15} /> }))
        : waiting
          ? []
          : (entries?.map(([id, name]) => ({
              id,
              name,
              icon: <FileText size={15} />,
            })) ?? []);

  function move(index: number) {
    if (!items.length) {
      return;
    }
    const next = (index + items.length) % items.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  useImperativeHandle(controls, () => (key) => {
    if (key === "Enter") {
      if (items[active]) {
        onPick(items[active]);
      }
      return;
    }
    move(active + (key === "ArrowDown" ? 1 : -1));
  });

  return (
    <div className="flex min-h-0 flex-col motion-safe:animate-[picker-enter_160ms_ease-out]">
      {latest && items.length > 0 && (
        <p className="text-sub shrink-0 px-3 py-2 text-xs font-medium">
          {m["chat.latest"]()}
        </p>
      )}
      <div
        aria-label={title}
        className="min-h-0 overflow-y-auto overscroll-contain"
        id={listId}
        ref={list}
        role="listbox"
      >
        {items.map((item, index) => (
          <div
            aria-selected={active === index}
            className="aria-selected:bg-hover flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 text-left motion-safe:transition-colors"
            id={`${listId}-${index}`}
            key={item.id}
            onClick={() => onPick(item)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onPick(item);
              }
            }}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActive(index)}
            role="option"
            tabIndex={-1}
          >
            <span
              aria-hidden="true"
              className="grid size-5.5 shrink-0 place-items-center"
            >
              {item.icon}
            </span>
            <span className="truncate text-[13px] font-medium">
              {item.name}
            </span>
            <span className="text-sub min-w-0 truncate text-xs">
              {item.description}
            </span>
          </div>
        ))}
      </div>
      {mode === "document" && documents.isError ? (
        <p role="alert">{m["errors.failure"]()}</p>
      ) : null}
      {!(
        items.length ||
        waiting ||
        (mode === "document" && documents.isError)
      ) && (
        <p className="text-sub p-3 text-sm">
          {latest ? m["chat.noDocuments"]() : m["chat.empty"]()}
        </p>
      )}
      {waiting && <progress className="w-full" />}
      {mode === "document" && !latest && !waiting && documents.hasNextPage && (
        <Button
          className="shrink-0"
          disabled={documents.isFetching}
          onClick={() => documents.fetchNextPage()}
        >
          {m["chat.more"]()}
        </Button>
      )}
    </div>
  );
}
