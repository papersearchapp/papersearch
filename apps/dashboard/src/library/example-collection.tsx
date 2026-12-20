import {
  Dialog,
  DialogContent,
  DialogTitle,
  DocumentGrid,
} from "@papersearch/ui";
import { IconBookmark, IconFile } from "@tabler/icons-react";
import { useParams } from "@tanstack/react-router";
import { useContext, useEffect, useState } from "react";
import { m } from "../paraglide/messages";
import { LibraryContext } from "./context";
import { examples, folders } from "./examples";

function Preview({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!file.type.startsWith("image/")) {
      return;
    }
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? (
    <img alt="" src={src} />
  ) : (
    <div className="bg-bg grid aspect-video place-items-center">
      <IconFile className="size-10" />
    </div>
  );
}

export function ExampleCollection() {
  const state = useContext(LibraryContext);
  const { folder, topic } = useParams({ strict: false });
  const [selected, select] = useState<string>();
  if (!state) {
    return null;
  }
  const { list, old, query, uploads, bookmarks, save } = state;
  const branch = folder === undefined ? undefined : folders[Number(folder)];
  const subject =
    topic === undefined ? undefined : branch?.topics[Number(topic)];
  const rows = [
    ...(folder === undefined
      ? uploads.map(({ id, file }) => ({
          id,
          title: file.name,
          note: "",

          preview: <Preview file={file} />,
        }))
      : []),
    ...examples
      .filter(
        (d) =>
          d.folder === Number(folder) &&
          (topic === undefined || subject?.ids.includes(d.id))
      )
      .map((d) => ({
        id: String(d.id),
        title: d.title(),
        note: d.note?.() ?? "",

        preview: (
          <img
            alt=""
            className="w-full object-cover"
            src={d.src}
            style={{ aspectRatio: 1 / d.height }}
          />
        ),
      })),
  ].filter((d) =>
    [d.title, d.note]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase())
  );
  if (old) {
    rows.reverse();
  }
  const current = rows.find((d) => d.id === selected);
  return (
    <section>
      {!rows.length && <p>{m["library.nothing"]()}</p>}
      <DocumentGrid list={list}>
        {rows.map((d) => (
          <div
            className="paper relative min-w-0"
            data-caption="false"
            key={d.id}
          >
            <button
              className={
                list
                  ? "border-line flex w-full items-center gap-3 border-b py-2 text-left"
                  : "block w-full text-left"
              }
              onClick={() => select(d.id)}
              type="button"
            >
              <div
                className={
                  list
                    ? "w-14 shrink-0"
                    : "overflow-hidden hover:scale-[1.025] motion-safe:transition-transform"
                }
              >
                {d.preview}
              </div>
              <strong className="caption block truncate">{d.title}</strong>
            </button>
          </div>
        ))}
      </DocumentGrid>
      {current && (
        <Dialog
          onOpenChange={(open) => {
            if (!open) {
              select(undefined);
            }
          }}
          open
        >
          <DialogContent
            aria-describedby={undefined}
            className="max-h-[90dvh] w-full max-w-[520px] gap-0 overflow-auto overscroll-y-none rounded-[18px] p-0"
            closeLabel={m["common.close"]()}
          >
            <div className="flex items-center gap-3 py-3 pr-14 pl-4">
              <DialogTitle className="min-w-0 flex-1 truncate">
                {current.title}
              </DialogTitle>
              <button
                aria-label={m["library.bookmark"]()}
                aria-pressed={bookmarks.includes(current.id)}
                className="hover:bg-hover rounded-lg p-2"
                onClick={() =>
                  save(
                    bookmarks.includes(current.id)
                      ? bookmarks.filter((id) => id !== current.id)
                      : [...bookmarks, current.id]
                  )
                }
                type="button"
              >
                <IconBookmark
                  fill={
                    bookmarks.includes(current.id) ? "currentColor" : "none"
                  }
                />
              </button>
            </div>
            {current.preview}
            {current.note && <p className="p-5">{current.note}</p>}
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
