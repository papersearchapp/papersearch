import type { Paper } from "@papersearch/contracts";
import type { modes } from "@papersearch/contracts/shared";
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { deleteDocument } from "../lib/documents/delete";
import { documentDetails as fetchDetails } from "../lib/documents/details";
import { listDocuments } from "../lib/documents/list";
import { retryDocument } from "../lib/documents/retry";
import { unwrap } from "../lib/result";
import { pending } from "./status";

export function documents(spaceId: string, search: string) {
  return queryOptions<readonly Paper[]>({
    queryKey: ["documents", spaceId, search],
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      if (search) {
        await new Promise((resolve) => setTimeout(resolve, 220));
        signal.throwIfAborted();
      }
      return listDocuments({ data: { spaceId, search }, signal }).then(unwrap);
    },
    refetchInterval: ({ state }) => (state.data?.some(pending) ? 1000 : 18_000),
  });
}

export function documentDetails(spaceId: string, paper: Paper) {
  return queryOptions({
    queryKey: ["detail", spaceId, paper.id, paper.status],
    queryFn: ({ signal }) =>
      fetchDetails({ data: { spaceId, id: paper.id }, signal }).then(unwrap),
    retry: false,
  });
}

type DocumentAction = "delete" | (typeof modes)[number];

export function useDocumentAction(
  spaceId: string,
  id: string,
  onDelete?: () => void
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: DocumentAction) => {
      const data = { spaceId, id };
      return action === "delete"
        ? deleteDocument({ data }).then(unwrap)
        : retryDocument({ data: { ...data, mode: action } }).then(unwrap);
    },
    onSuccess: async (_, action) => {
      if (action === "delete") {
        onDelete?.();
      } else {
        client.invalidateQueries({ queryKey: ["detail", spaceId, id] });
      }
      await client.invalidateQueries({ queryKey: ["documents", spaceId] });
    },
  });
}
