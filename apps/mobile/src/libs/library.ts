import { listing } from "@papersearch/contracts";
import { Effect, Schema } from "effect";
import { useFocusEffect } from "expo-router";
import { createContext, use, useCallback, useRef, useState } from "react";
import { Expired } from "../error";
import { endpoint, request } from "./api";
import { getMessages } from "./locale";
import { loadWorkspaces, restoreSession } from "./session";
import { libraryTags } from "./tags";

const loadLibrary = Effect.gen(function* () {
  const profile = yield* loadWorkspaces;
  if (!profile) {
    return "login" as const;
  }
  if (!profile.current) {
    return "workspace" as const;
  }
  const token = yield* restoreSession;
  if (!token) {
    return "login" as const;
  }
  const origin = endpoint;
  const workspace = profile.current.id;
  const { data, token: renewed } = yield* request(
    `spaces/${profile.current.id}/documents`,
    token
  );
  const documents = yield* Schema.decodeUnknownEffect(listing)(data);
  const m = getMessages();
  return {
    baseUrl: `${origin}/api/spaces/${workspace}/documents`,
    headers: {
      "X-Papersearch-Native": "1",
      Authorization: `Bearer ${renewed ?? token}`,
    },
    documents,
    groups: libraryTags(documents, [
      m.invoices({}),
      m.contracts({}),
      m.receipts({}),
      m.personal({}),
    ]),
  };
}).pipe(Effect.timeout("20 seconds"));

export function useLibraryState() {
  const [library, setLibrary] = useState<
    Effect.Success<typeof loadLibrary> | "error"
  >();
  const [refreshing, setRefreshing] = useState(false);
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setRefreshing(true);
    Effect.runPromise(loadLibrary, { signal })
      .then((value) => {
        if (!signal.aborted) {
          setLibrary(value);
        }
      })
      .catch((error) => {
        if (!signal.aborted) {
          setLibrary(error instanceof Expired ? "login" : "error");
        }
      })
      .finally(() => {
        if (!signal.aborted) {
          setRefreshing(false);
        }
      });
  }, []);
  useFocusEffect(
    useCallback(() => {
      setLibrary(undefined);
      refresh();
      return () => active.current?.abort();
    }, [refresh])
  );
  return { library, refresh, refreshing };
}
export const LibraryContext = createContext<ReturnType<
  typeof useLibraryState
> | null>(null);
export function useLibrary() {
  const value = use(LibraryContext);
  if (!value) {
    throw new Error("Missing library provider");
  }
  return value;
}
