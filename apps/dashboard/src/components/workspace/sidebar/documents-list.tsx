import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@pilot/ui";
import { Link } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Ellipsis, Info, Pin, PinOff } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { message } from "@/lib/result";
import { m } from "@/paraglide/messages";
import type { DocumentEntry, Space } from "./use-documents";
import { useDocuments } from "./use-documents";

export type { DocumentEntry, Space } from "./use-documents";

interface DocumentsListProps {
  active?: string;
  onPin: (entry: DocumentEntry) => void;
  pins: DocumentEntry[];
  previewEntries?: DocumentEntry[];
  search: string;
  showPanel: (entry: DocumentEntry) => void;
  space: Space;
}

export function DocumentsList({
  space,
  search,
  active,
  pins,
  previewEntries,
  onPin,
  showPanel,
}: DocumentsListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data, hasNextPage, isFetching, fetchNextPage, error, refetch } =
    useDocuments(space, search);

  const documents = useMemo(() => {
    const pinnedIds = new Set(pins.map(([id]) => id));
    const visible = pins.filter(([, title]) =>
      title.toLowerCase().includes(search)
    );

    for (const page of [
      {
        items:
          previewEntries?.filter(([, title]) =>
            title.toLowerCase().includes(search)
          ) ?? [],
      },
      ...(data?.pages ?? []),
    ]) {
      for (const item of page.items) {
        if (!pinnedIds.has(item[0])) {
          visible.push(item);
        }
      }
    }

    return visible;
  }, [data, pins, previewEntries, search]);

  const count = documents.length;

  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 46,
    overscan: 6,
  });

  const rows = virtualizer.getVirtualItems();
  const lastIndex = rows.at(-1)?.index ?? -1;

  useEffect(() => {
    if (!error && hasNextPage && !isFetching && lastIndex >= count - 16) {
      fetchNextPage();
    }
  }, [error, count, lastIndex, hasNextPage, isFetching, fetchNextPage]);

  return (
    <SidebarContent
      className="workspace-scroll overscroll-y-none pr-1 pl-2.5"
      ref={scrollRef}
    >
      {data && count === 0 && (
        <p className="text-sub px-3 py-2">{m["sidebar.empty"]()}</p>
      )}
      <SidebarMenu
        className="relative shrink-0"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {rows.map((row) => {
          const document = documents[row.index];

          if (!document) {
            return null;
          }

          const [id, title, added] = document;
          const pinned = pins.some(([pin]) => pin === id);

          return (
            <SidebarMenuItem
              aria-posinset={row.index + 1}
              aria-setsize={hasNextPage ? -1 : count}
              className="workspace-document hover:bg-hover focus-within:bg-hover has-data-popup-open:bg-hover absolute inset-x-0 top-0 rounded-xl"
              key={id}
              style={{ transform: `translateY(${row.start}px)` }}
            >
              <SidebarMenuButton
                className="text-ink/80 h-11 rounded-xl pr-(--action-gutter) pl-3 text-[15px]"
                isActive={active === id}
                render={
                  <Link
                    params={{ documentId: id }}
                    to={
                      space.documents
                        ? "/mockup/documents/$documentId"
                        : "/documents/$documentId"
                    }
                  />
                }
                title={title}
              >
                <div className="workspace-title">{title}</div>
                {pinned && <Pin className="ml-auto fill-current" />}
              </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`${m["sidebar.options"]()} · ${title}`}
                  className="workspace-options text-ink/80 hover:text-ink absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-lg"
                >
                  <Ellipsis className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="workspace-ui workspace-menu min-w-48 border text-[14px]">
                  <DropdownMenuItem
                    icon={pinned ? PinOff : Pin}
                    onClick={() => onPin(document)}
                  >
                    {pinned ? m["sidebar.unpin"]() : m["sidebar.pin"]()}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    icon={Info}
                    onClick={() => showPanel([id, title, added])}
                  >
                    {m["sidebar.details"]()}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
      {isFetching && (
        <p className="text-sub px-3 py-2" role="status">
          {m["sidebar.loading"]()}
        </p>
      )}
      {error && (
        <div className="px-3 py-2">
          <p role="alert">{message(error)}</p>
          <button
            className="text-ink underline"
            onClick={() => (hasNextPage ? fetchNextPage() : refetch())}
            type="button"
          >
            {m["sidebar.retry"]()}
          </button>
        </div>
      )}
    </SidebarContent>
  );
}
