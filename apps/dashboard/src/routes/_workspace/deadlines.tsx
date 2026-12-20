import { createFileRoute } from "@tanstack/react-router";
import { useContext } from "react";
import { Collection } from "../../library/collection";
import { LibraryContext } from "../../library/context";
import { m } from "../../paraglide/messages";

export const Route = createFileRoute("/_workspace/deadlines")({
  staticData: { section: "deadlines" },
  component: function Deadlines() {
    const state = useContext(LibraryContext);
    if (!state) {
      return null;
    }
    return (
      <Collection
        caption={(paper) => (
          <small className="text-brand">{paper.dates.join(", ")}</small>
        )}
        empty={m["deadlines.nodates"]()}
        rows={state.rows.filter((row) => row.dates.length)}
        state={state}
      >
        <div>
          <p>{m["deadlines.verify"]()}</p>
        </div>
      </Collection>
    );
  },
});
