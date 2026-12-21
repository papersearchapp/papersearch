import { Identity, publicOrigin } from "@papersearch/auth";
import { Config, Effect } from "effect";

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
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > limit) {
      return null;
    }
    chunks.push(new Uint8Array(chunk));
  }
  return new Request(request, { body: new Blob(chunks) });
}

export const handleAuth = Effect.fn("Dashboard.auth")(function* (
  request: Request
) {
  const origin = yield* publicOrigin;
  const from = request.headers.get("origin");
  const browser = Boolean(
    from ||
      request.headers.has("sec-fetch-site") ||
      !request.headers.has("x-papersearch-native")
  );
  if (
    (from && from !== origin) ||
    (request.method !== "GET" &&
      !from &&
      (browser || request.headers.has("cookie")))
  ) {
    return Response.json({ error: "origin" }, { status: 403 });
  }

  const maxBytes = yield* Config.Int("MAX_BYTES").pipe(
    Config.withDefault(25_000_000)
  );
  const bounded = yield* Effect.tryPromise(() =>
    limitBody(request, maxBytes + 65_536)
  );
  if (!bounded) {
    return Response.json({ error: "size" }, { status: 413 });
  }

  const { auth, mfa } = yield* Identity;
  const path = new URL(request.url).pathname.replace(/\/+$/u, "");
  if (
    (mfa === "required" && path.endsWith("/two-factor/disable")) ||
    (mfa === "disabled" && path.endsWith("/two-factor/enable"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const response = yield* Effect.tryPromise(() => auth.handler(bounded)).pipe(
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
