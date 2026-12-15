import { afterEach, expect, mock, spyOn, test } from "bun:test";
import type { Paper } from "@papersearch/contracts";
import { QueryClient } from "@tanstack/react-query";
import * as documentsApi from "../src/lib/documents/functions";
import type { ApiResult } from "../src/lib/result";
import * as workspacesApi from "../src/lib/workspaces/functions";
import { workspaceMembers } from "../src/lib/workspaces/queries";
import { documentDetails, documents } from "../src/library/queries";

const spaceId = crypto.randomUUID();
const paper = {
  id: crypto.randomUUID(),
  name: "test.txt",
  mime: "text/plain",
  created: "2026-01-01",
  status: "running",
  stage: "reading",
  preview: false,
  kind: null,
  reason: null,
  issuer: null,
  tags: [],
  dates: [],
} satisfies Paper;

afterEach(() => {
  mock.restore();
});

test("document queries isolate workspaces, search terms and processing states", async () => {
  const client = new QueryClient();
  const request = spyOn(documentsApi, "listDocuments").mockResolvedValue({
    ok: true,
    value: [paper],
  });
  const query = documents(spaceId, "a & b");
  expect(await client.fetchQuery(query)).toEqual([paper]);
  expect(request.mock.calls[0][0].data).toEqual({ spaceId, search: "a & b" });
  expect(client.getQueryData(documents(spaceId, "").queryKey)).toBeUndefined();
  expect(
    client.getQueryData(documents(crypto.randomUUID(), "a & b").queryKey)
  ).toBeUndefined();

  const detail = documentDetails(spaceId, paper);
  spyOn(documentsApi, "documentDetails").mockResolvedValue({
    ok: true,
    value: { pages: [], result: null },
  });
  await client.fetchQuery(detail);
  expect(
    client.getQueryData(
      documentDetails(spaceId, { ...paper, status: "ready" }).queryKey
    )
  ).toBeUndefined();
  client.clear();
});

test("cancelling an inspector query aborts its fetch", async () => {
  const client = new QueryClient();
  const request = spyOn(documentsApi, "documentDetails").mockResolvedValue({
    ok: true,
    value: { pages: [], result: null },
  });
  const detail = documentDetails(spaceId, paper);
  const pending = client.fetchQuery(detail);
  await client.cancelQueries(detail);
  await expect(pending).rejects.toThrow();
  expect(request.mock.calls[0][0].signal?.aborted).toBe(true);
  expect(client.getQueryData(detail.queryKey)).toBeUndefined();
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
