import { createFileRoute } from "@tanstack/react-router";
import { useContext } from "react";
import { Collection } from "../../library/collection";
import { LibraryContext } from "../../library/context";
import { m } from "../../paraglide/messages";

export const Route = createFileRoute("/_workspace/")({
  staticData: { section: "documents" },
  component: function Documents() {
    const state = useContext(LibraryContext);
    if (!state) {
      return null;
    }
    return (
      <Collection
        empty={state.query ? m["library.nothing"]() : m["library.empty"]()}
        rows={state.rows}
        state={state}
      />
    );
  },
});
