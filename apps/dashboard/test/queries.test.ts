import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { ApiResult } from "../src/lib/result";
import * as workspacesApi from "../src/lib/workspaces/functions";
import { workspaceMembers } from "../src/lib/workspaces/queries";

const spaceId = crypto.randomUUID();

afterEach(() => {
  mock.restore();
});

test("late member responses stay in the workspace that requested them", async () => {
  const client = new QueryClient();
  const first = workspaceMembers(spaceId);
  const second = workspaceMembers(crypto.randomUUID());
  const slow = Promise.withResolvers<ApiResult<{ email: string }[]>>();
  spyOn(workspacesApi, "listMembers")
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce({
      ok: true,
      value: [{ email: "two@example.test" }],
    });
  const pending = client.fetchQuery(first);
  await client.fetchQuery(second);
  slow.resolve({ ok: true, value: [{ email: "one@example.test" }] });
  await pending;
  expect(client.getQueryData(second.queryKey)).toEqual([
    { email: "two@example.test" },
  ]);
  expect(client.getQueryData(first.queryKey)).toEqual([
    { email: "one@example.test" },
  ]);
  client.clear();
});
