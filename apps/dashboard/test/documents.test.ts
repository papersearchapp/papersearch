import { afterEach, expect, mock, spyOn, test } from "bun:test";
import type { Paper } from "@papersearch/contracts";
import { Database } from "@papersearch/db";
import { QueryClient } from "@tanstack/react-query";
import * as start from "@tanstack/react-start";
import * as server from "@tanstack/react-start/server";
import { Effect } from "effect";
import type { z } from "zod";
import * as details from "../src/lib/documents/details";
import * as lists from "../src/lib/documents/list";
import { runtime } from "../src/lib/runtime.server";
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
  const request = spyOn(lists, "listDocuments").mockResolvedValue({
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
  spyOn(details, "documentDetails").mockResolvedValue({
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
  const request = spyOn(details, "documentDetails").mockResolvedValue({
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

// Bun runs without Start's compiler. Capture the inline validator and handler
// before Start replaces the handler with a client fetcher.
async function documentOperation(name: "retry" | "delete" | "upload") {
  const builder = {
    validator(schema: z.ZodType) {
      return {
        middleware: () => ({ handler: (run: unknown) => ({ schema, run }) }),
      };
    },
  };

  const create = spyOn(start, "createServerFn").mockReturnValue(
    builder as unknown as ReturnType<typeof start.createServerFn>
  );

  try {
    const module = await import(`../src/lib/documents/${name}.ts?handler-test`);

    return module[`${name}Document`] as {
      schema: z.ZodType;
      run: (input: {
        data: unknown;
        context: { user: { id: string }; rateLimit: typeof Effect.void };
      }) => Promise<unknown>;
    };
  } finally {
    create.mockRestore();
  }
}

test("the upload validator requires a workspace and an actual file", async () => {
  const { schema: uploadInput } = await documentOperation("upload");

  const form = new FormData();
  form.set("file", "not a file");
  expect(uploadInput.safeParse(form).success).toBe(false);
  form.set("spaceId", crypto.randomUUID());
  expect(uploadInput.safeParse(form).success).toBe(false);
  form.set("file", new File(["test"], "test.txt"));
  expect(uploadInput.safeParse(form).success).toBe(true);
});

test("document actions require both UUIDs and a supported mode", async () => {
  const { schema: retryInput } = await documentOperation("retry");

  const valid = {
    spaceId: crypto.randomUUID(),
    id: crypto.randomUUID(),
    mode: "ocr",
  };
  expect(retryInput.safeParse(valid).success).toBe(true);
  for (const change of [
    { spaceId: "../auth" },
    { id: "invalid" },
    { mode: "unknown" },
    { path: "other" },
  ]) {
    expect(retryInput.safeParse({ ...valid, ...change }).success).toBe(false);
  }
});

test("a nonmember cannot read a revision before retry or deletion", async () => {
  const person = crypto.randomUUID();
  const membership = mock(() => Promise.resolve(undefined));
  const read = mock(() => Promise.resolve({ revision: 1, status: "ready" }));

  const db = {
    query: {
      members: { findFirst: membership },
      documents: { findFirst: read },
    },
  } as unknown as Database["Service"]["db"];

  spyOn(server, "getRequest").mockReturnValue(
    new Request("https://dashboard.papersearch.localhost")
  );
  spyOn(runtime, "runPromise").mockImplementation(
    (task) =>
      Effect.runPromise(
        Effect.provideService(task, Database, { db }) as Effect.Effect<unknown>
      ) as never
  );

  for (const name of ["retry", "delete"] as const) {
    const { schema, run } = await documentOperation(name);

    const data = schema.parse({
      spaceId,
      id: paper.id,
      ...(name === "retry" ? { mode: "ocr" } : {}),
    });

    const result = await run({
      data,
      context: { user: { id: person }, rateLimit: Effect.void },
    });

    expect(result).toEqual({ ok: false, reason: "failure" });
  }

  expect(membership).toHaveBeenCalledTimes(2);
  expect(membership).toHaveBeenCalledWith({
    where: { space: spaceId, person },
    columns: { space: true },
  });
  expect(read).not.toHaveBeenCalled();
});
