import { createFileRoute } from "@tanstack/react-router";
import { useContext } from "react";
import { Collection } from "../../library/collection";
import { LibraryContext } from "../../library/context";
import { m } from "../../paraglide/messages";

export const Route = createFileRoute("/_workspace/processing")({
  staticData: { section: "processing" },
  component: function Processing() {
    const state = useContext(LibraryContext);
    if (!state) {
      return null;
    }
    const processing = state.rows.filter((row) => row.status !== "ready");
    return (
      <Collection
        empty={m["library.nothing"]()}
        rows={processing}
        state={state}
      >
        <div>
          <p className="flex flex-wrap gap-3 tabular-nums">
            {(
              ["uploading", "queued", "running", "partial", "failed"] as const
            ).map((status) => (
              <span key={status}>
                {m[`processing.${status}`]()} ·{" "}
                {processing.filter((row) => row.status === status).length}
              </span>
            ))}
          </p>
        </div>
      </Collection>
    );
  },
});
