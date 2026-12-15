import { queryOptions } from "@tanstack/react-query";
import { unwrap } from "../result";
import { listMembers } from "./functions";

export function workspaceMembers(spaceId: string) {
  return queryOptions({
    queryKey: ["members", spaceId],
    queryFn: ({ signal }) =>
      listMembers({ data: { spaceId }, signal }).then(unwrap),
    retry: false,
  });
}
