import { afterAll, afterEach, expect, mock, spyOn, test } from "bun:test";
import { detail, listing } from "@papersearch/contracts";
import type { Schema } from "effect";
import { Effect, ManagedRuntime } from "effect";
import type { Body, WorkspacePath } from "../src/lib/api.server";
import { DashboardApi, DashboardApiLive } from "../src/lib/api.server";
import { retryInput } from "../src/lib/documents/inputs";
import { identified, invitation } from "../src/lib/responses.server";
import { message, unwrap } from "../src/lib/result";
import { m } from "../src/paraglide/messages";

const headers = new Headers({
  cookie: "session=test",
  origin: "https://example.test",
  "x-real-ip": "192.0.2.1",
  authorization: "Bearer ignored",
  "x-papersearch-native": "1",
});

const runtime = ManagedRuntime.make(DashboardApiLive);

function call<T>(path: WorkspacePath, schema: Schema.Decoder<T>, body?: Body) {
  return runtime.runPromise(
    Effect.gen(function* () {
      const api = yield* DashboardApi;
      return yield* api(headers, path, schema, body);
    })
  );
}

afterAll(() => runtime.dispose());

afterEach(() => {
  mock.restore();
});

test("document actions require both UUIDs and a supported mode", () => {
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

test("only browser session headers are forwarded to workspace endpoints", async () => {
  const id = crypto.randomUUID();
  const response = Response.json({ id, token: "discard" });
  response.headers.append("set-cookie", "session=test; HttpOnly");
  response.headers.append("set-cookie", "other=1; HttpOnly");
  const request = spyOn(globalThis, "fetch").mockResolvedValue(response);
  expect(await call("spaces", identified, {})).toEqual({
    value: { id },
    cookies: ["session=test; HttpOnly", "other=1; HttpOnly"],
  });
  const [input, options] = request.mock.calls[0];
  expect(String(input)).toEndWith("/api/spaces");
  expect(options?.method).toBe("POST");
  const sent = new Headers(options?.headers);
  expect(sent.get("cookie")).toBe("session=test");
  expect(sent.get("origin")).toBe("https://example.test");
  expect(sent.get("x-real-ip")).toBe("192.0.2.1");
  expect(sent.has("authorization")).toBe(false);
  expect(sent.has("x-papersearch-native")).toBe(false);
});

test("malformed success responses never reach the client", async () => {
  const request = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response("broken")
  );
  await expect(call("spaces", identified, {})).rejects.toMatchObject({
    reason: "failure",
  });
  request.mockResolvedValue(Response.json({ code: "malformed" }));
  await expect(
    call("spaces/test/members", invitation, {})
  ).rejects.toMatchObject({ reason: "failure" });
  request.mockResolvedValue(
    Response.json({ pages: [{ number: 1, normalized: 42 }], result: null })
  );
  await expect(
    call("spaces/test/documents/test/detail", detail)
  ).rejects.toMatchObject({
    reason: "failure",
  });
  request.mockResolvedValue(Response.json([{ status: "deleting" }]));
  await expect(call("spaces/test/documents", listing)).rejects.toMatchObject({
    reason: "failure",
  });
  request.mockResolvedValue(new Response(null, { status: 204 }));
  await expect(call("spaces", identified, {})).rejects.toMatchObject({
    reason: "failure",
  });
  expect(message(new Error("private"))).toBe(m["errors.failure"]());
});

test("expired sessions, busy documents and non-JSON errors stay distinct", async () => {
  const request = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(null, { status: 401 })
  );
  await expect(call("spaces", identified, {})).rejects.toMatchObject({
    reason: "expired",
  });
  request.mockResolvedValue(Response.json({ error: "busy" }, { status: 409 }));
  await expect(
    call("spaces/test/documents/test/delete", identified, {})
  ).rejects.toMatchObject({ reason: "documentBusy" });
  expect(() => unwrap({ ok: false, reason: "documentBusy" })).toThrow(
    m["errors.documentBusy"]()
  );
  request.mockResolvedValue(new Response("unavailable", { status: 503 }));
  await expect(call("spaces", identified, {})).rejects.toMatchObject({
    reason: "serviceUnavailable",
  });
});

test("upload responses require a valid document ID", async () => {
  const body = new FormData();
  body.set("file", new File(["test"], "test.txt"));
  const request = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ id: "malformed" })
  );
  await expect(
    call("spaces/test/documents", identified, body)
  ).rejects.toMatchObject({
    reason: "failure",
  });
  const id = crypto.randomUUID();
  request.mockResolvedValue(Response.json({ id }, { status: 202 }));
  expect((await call("spaces/test/documents", identified, body)).value).toEqual(
    { id }
  );
  expect(request.mock.calls[0][1]?.body).toBe(body);
});
