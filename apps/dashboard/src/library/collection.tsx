import {
  Button,
  DocumentGrid,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@papersearch/ui";
import {
  FileText,
  LayoutGrid,
  List,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";

import { m } from "../paraglide/messages";
import { documentAsset } from "../paths";
import type { LibraryState } from "./context";
import { DocumentActions } from "./document-actions";
import { DocumentStatus } from "./status";

export function ViewOptions({
  list,
  old,
  view,
  sort,
}: Pick<LibraryState, "list" | "old"> & {
  view: (list: boolean) => void;
  sort: (old: boolean) => void;
}) {
  return (
    <details className="view-options">
      <summary
        aria-label={m["library.viewOptions"]()}
        title={m["library.viewOptions"]()}
      >
        <SlidersHorizontal />
      </summary>
      <footer className="bg-surface border-line shadow-control absolute top-full right-0 z-10 rounded-xl border p-2 text-[13px] [&>div]:flex">
        <Select
          items={{ recent: m["library.recent"](), old: m["library.old"]() }}
          onValueChange={(value) => sort(value === "old")}
          value={old ? "old" : "recent"}
        >
          <SelectTrigger aria-label={m["library.sortBy"]()} size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">{m["library.recent"]()}</SelectItem>
            <SelectItem value="old">{m["library.old"]()}</SelectItem>
          </SelectContent>
        </Select>
        <div>
          <Button
            aria-label={m["library.gallery"]()}
            aria-pressed={!list}
            onClick={() => view(false)}
            size="icon"
          >
            <LayoutGrid />
          </Button>
          <Button
            aria-label={m["library.list"]()}
            aria-pressed={list}
            onClick={() => view(true)}
            size="icon"
          >
            <List />
          </Button>
        </div>
      </footer>
    </details>
  );
}
export function Collection({
  children,
  rows,
  empty,
  state,
  caption,
}: {
  children?: React.ReactNode;
  rows: LibraryState["rows"];
  empty: string;
  state: LibraryState;
  caption?: (row: LibraryState["rows"][number]) => React.ReactNode;
}) {
  const { list, old } = state;
  const { spaceId, busy, input, selected, select, alert } = state;
  const data = old ? [...rows].reverse() : rows;
  return (
    <section>
      {children}

      {data.length ? (
        <DocumentGrid list={list}>
          {data.map((d) => (
            <div
              className="paper relative min-w-0"
              data-caption={
                Boolean(caption) || d.status !== "ready" || !d.preview
              }
              key={d.id}
            >
              <button
                aria-pressed={selected === d.id}
                className="group/paper group-data-[list=true]:border-line w-full text-left group-data-[list=true]:flex group-data-[list=true]:items-center group-data-[list=true]:gap-[14px] group-data-[list=true]:border-b group-data-[list=true]:py-[10px] group-data-[list=true]:pr-[46px]"
                onClick={() => select(d.id)}
                type="button"
              >
                <div className="preview border-line bg-bg group-aria-pressed/paper:outline-sub [&_svg]:text-sub grid place-items-center overflow-hidden rounded-[13px] border p-[18px] group-aria-pressed/paper:outline-2 group-data-[list=true]:h-14 group-data-[list=true]:w-[50px] group-data-[list=true]:shrink-0 group-data-[list=true]:p-[5px] [&_svg]:size-[35px]">
                  {d.preview ? (
                    <img
                      alt=""
                      className="min-h-0 w-full object-contain group-data-[list=true]:h-full motion-safe:transition-transform motion-safe:duration-350 motion-safe:group-hover/paper:scale-[1.025]"
                      loading="lazy"
                      src={documentAsset(
                        `spaces/${spaceId}/documents/${d.id}`,
                        "thumbnail"
                      )}
                    />
                  ) : (
                    <FileText />
                  )}
                </div>
                <div className="caption min-w-0 px-[3px] pt-[10px] group-data-[list=true]:flex-1 group-data-[list=true]:p-0 [&_b]:font-[550] [&_small]:mt-[3px] [&_small]:text-xs">
                  <b className="block truncate">{d.name}</b>
                  {caption?.(d)}
                  <DocumentStatus paper={d} />
                </div>
              </button>
              <DocumentActions
                fail={alert}
                onDelete={() => select((id) => (id === d.id ? "" : id))}
                paper={d}
                spaceId={spaceId}
              />
            </div>
          ))}
        </DocumentGrid>
      ) : busy ? null : (
        <button
          className="border-line bg-bg text-sub hover:border-brand [&_b]:text-ink flex min-h-[40vh] w-full flex-col items-center justify-center gap-[10px] rounded-[17px] border border-dashed text-center [&_b]:text-[18px] [&_b]:font-[550] [&_svg]:size-[35px]"
          onClick={() => input.current?.click()}
          type="button"
        >
          <UploadCloud />
          <b>{empty}</b>
          <span>{m["upload.drop"]()}</span>
        </button>
      )}
    </section>
  );
}
