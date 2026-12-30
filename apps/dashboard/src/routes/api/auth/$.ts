import { Identity } from "@pilot/auth";
import { createFileRoute } from "@tanstack/react-router";
import { Config, Effect } from "effect";
import { runtime } from "../../../lib/runtime.server";

async function limitBody(request: Request, limit: number) {
  const length = request.headers.get("content-length");

  if (length !== null && !request.headers.has("transfer-encoding")) {
    return Number(length) <= limit ? request : null;
  }

  if (!request.body) {
    return request;
  }

  // Chunked requests have no declared length. Stop reading at the same limit.
  const chunks: BlobPart[] = [];
  let size = 0;

  const reader = request.body.getReader();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      size += value.byteLength;

      if (size > limit) {
        await reader.cancel();

        return null;
      }

      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }

  return new Request(request, { body: new Blob(chunks) });
}

const handleAuth = Effect.fn("Dashboard.auth")(function* (request: Request) {
  const { origin, auth, trustProxy, providers } = yield* Identity;
  const path = new URL(request.url).pathname;
  const appleCallback =
    providers.includes("apple") && path === "/api/auth/callback/apple";
  const from = request.headers.get("origin");

  const browser = Boolean(
    from ||
      request.headers.has("sec-fetch-site") ||
      !request.headers.has("x-pilot-native")
  );

  const applePost =
    appleCallback &&
    request.method === "POST" &&
    from === "https://appleid.apple.com";

  // Reject mismatched origins to reduce CSRF risk. Only cookie-free native
  // POSTs may omit Origin. Redirects can arrive as GETs without Origin.
  if (
    (from && from !== origin && !applePost) ||
    (request.method !== "GET" &&
      !from &&
      (browser || request.headers.has("cookie")))
  ) {
    return Response.json({ error: "origin" }, { status: 403 });
  }

  const maxBytes = yield* Config.Int("MAX_BYTES").pipe(
    Config.withDefault(25_000_000)
  );

  // Cap the body at MAX_BYTES plus 64 KiB to bound memory use when buffering
  // requests without a declared length.
  const bounded = yield* Effect.tryPromise(() =>
    limitBody(request, maxBytes + 65_536)
  );

  if (!bounded) {
    return Response.json({ error: "size" }, { status: 413 });
  }

  // Browser actions go through server functions. Expose only redirects and
  // the signed bearer client's credential endpoints on the raw HTTP surface.
  const callback =
    applePost ||
    (request.method === "GET" &&
      (appleCallback ||
        path === "/api/auth/callback/google" ||
        /^\/api\/auth\/reset-password\/[^/]+$/u.test(path)));

  const native =
    !browser &&
    request.method === "POST" &&
    !request.headers.has("cookie") &&
    [
      "/api/auth/sign-in/email",
      "/api/auth/sign-up/email",
      "/api/auth/sign-out",
    ].includes(path);

  if (!(callback || native)) {
    return Response.json(
      { error: "forbidden" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const clean = new Headers(bounded.headers);
  clean.delete("x-pilot-client-ip");

  if (browser) {
    clean.delete("authorization");
  }

  if (!trustProxy) {
    clean.set("x-pilot-client-ip", "127.0.0.1");
  }

  const response = yield* Effect.tryPromise(() =>
    auth.handler(new Request(bounded, { headers: clean }))
  ).pipe(
    Effect.orElseSucceed(() =>
      Response.json({ error: "unavailable" }, { status: 503 })
    )
  );

  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  if (browser) {
    headers.delete("set-auth-token");
  }

  return new Response(response.body, { status: response.status, headers });
});

function handle({ request }: { request: Request }) {
  return runtime.runPromise(handleAuth(request), { signal: request.signal });
}

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handle, POST: handle } },
});
