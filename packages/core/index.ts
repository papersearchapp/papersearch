import { connection, web } from "@papersearch/config";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { list, read, upload } from "./documents";
import type { Services } from "./runtime";
import { Problem, run } from "./runtime";
import {
  accept,
  access,
  account,
  createSpace,
  home,
  manage,
} from "./workspaces";

export { runtime } from "./runtime";
export const bootstrap = (headers: Headers) =>
  run(async (s) => home(s.db, await account(s, headers)));
const limit = connection.parse(process.env).MAX_BYTES;
const origin = web.parse(process.env).PUBLIC_URL;
const api = new Hono();
api.onError(() => Response.json({ error: "unavailable" }, { status: 503 }));
api.use("*", async (c, next) => {
  const req = c.req.raw;
  const from = req.headers.get("origin");
  if (
    (from && from !== origin) ||
    (req.method !== "GET" &&
      !from &&
      (!req.headers.has("x-papersearch-native") ||
        req.headers.has("cookie") ||
        req.headers.has("sec-fetch-site")))
  ) {
    return c.json({ error: "origin" }, 403);
  }
  await next();
  c.res.headers.set("Cache-Control", "private, no-store");
  c.res.headers.set("X-Content-Type-Options", "nosniff");
  if (
    from ||
    req.headers.has("sec-fetch-site") ||
    !req.headers.has("x-papersearch-native")
  ) {
    c.res.headers.delete("set-auth-token");
  }
});
api.use("/api/*", bodyLimit({ maxSize: limit + 65_536 }));
async function dispatch(s: Services, r: Request) {
  const url = new URL(r.url);
  const [, prefix, section, key, action, doc, operation] =
    url.pathname.split("/");
  if (prefix !== "api") {
    throw new Problem(404, "missing");
  }
  if (section === "auth") {
    return s.auth.handler(r);
  }
  const person = await account(s, r.headers);
  const post = r.method === "POST";
  if (section === "home" && !post) {
    return Response.json(await home(s.db, person));
  }
  if (section === "invites" && post) {
    await accept(s.db, person, (await r.json())?.code);
    return Response.json({ ok: true });
  }
  if (section === "spaces") {
    if (!key && post) {
      const created = await createSpace(
        s.db,
        person.id,
        (await r.json())?.name
      );
      if (!created) {
        throw new Problem(409, "duplicate");
      }
      return Response.json({ id: created.id });
    }
    const grant = await access(s.db, person.id, key);
    if (action === "members") {
      return Response.json(
        await manage(s.db, grant, post ? await r.json() : undefined)
      );
    }
    if (action === "documents") {
      if (!doc) {
        return post
          ? upload(s, grant, (await r.formData()).get("file"), limit)
          : list(s, grant, url.searchParams.get("q") ?? "");
      }
      if (
        post
          ? operation === "retry"
          : ["detail", "original", "thumbnail"].includes(operation)
      ) {
        return read(
          s,
          grant,
          doc,
          operation,
          url.searchParams.get("mode") ?? undefined
        );
      }
    }
  }
  throw new Problem(404, "missing");
}
api.on(["GET", "POST"], "/api/*", async (c) => {
  const result = await run((s) => dispatch(s, c.req.raw));
  return result.ok
    ? result.value
    : c.json({ error: result.error.code }, result.error.status);
});
api.get("/health", (c) => c.text("ok"));

export { api };
