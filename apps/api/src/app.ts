import { Identity, publicOrigin } from "@papersearch/auth";
import { httpRequest } from "@papersearch/telemetry";
import { Effect, Schema } from "effect";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { routePath } from "hono/route";
import {
  deleteDocument,
  downloadDocument,
  getDocumentDetails,
  list,
  maxBytes,
  retryDocument,
  upload,
} from "./documents";
import { invalid, Problem } from "./error";
import { respond, runtime } from "./runtime";
import {
  accept,
  access,
  account,
  createSpace,
  inviteMember,
  listMembers,
} from "./workspaces";

export { runtime } from "./runtime";

const origin = Effect.runSync(publicOrigin);

const limit = Effect.runSync(maxBytes);

export const api = new Hono();

api.onError(() => Response.json({ error: "unavailable" }, { status: 503 }));
api.notFound(() => Response.json({ error: "missing" }, { status: 404 }));
api.get("/health", (c) => c.text("ok"));

api.use("/api/*", (c, next) =>
  runtime.runPromise(
    httpRequest("Api.request", c.req.method, routePath(c, -1), async () => {
      await next();
      return c.res;
    })
  )
);

const authorizeOrigin = Effect.fn("Api.origin")(function* (request: Request) {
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
    return yield* Effect.fail(new Problem({ status: 403, code: "origin" }));
  }

  return browser;
});

api.use("/api/*", (c, next) =>
  respond(
    Effect.gen(function* () {
      const browser = yield* authorizeOrigin(c.req.raw);

      yield* Effect.tryPromise(next);
      c.res.headers.set("Cache-Control", "private, no-store");
      c.res.headers.set("X-Content-Type-Options", "nosniff");
      if (browser) {
        c.res.headers.delete("set-auth-token");
      }

      return c.res;
    })
  )
);

api.use("/api/*", bodyLimit({ maxSize: limit + 65_536 }));

const json = Effect.fn("Api.json")(function* (request: Request) {
  const body: unknown = yield* Effect.tryPromise({
    try: () => request.json(),
    catch: () => invalid,
  });

  return yield* Schema.decodeUnknownEffect(
    Schema.Record(Schema.String, Schema.Unknown)
  )(body).pipe(Effect.mapError(() => invalid));
});

api.on(["GET", "POST"], "/api/auth/*", (c) =>
  respond(
    Effect.gen(function* () {
      const { auth } = yield* Identity;
      return yield* Effect.tryPromise(() => auth.handler(c.req.raw));
    })
  )
);

api.get("/api/home", (c) =>
  respond(
    Effect.gen(function* () {
      const person = yield* account(c.req.raw.headers);
      const identity = yield* Identity;
      return Response.json(yield* identity.profile(person));
    })
  )
);

api.post("/api/invites", (c) =>
  respond(
    Effect.gen(function* () {
      const person = yield* account(c.req.raw.headers);
      const { code } = yield* json(c.req.raw);

      yield* accept(person, code);
      return Response.json({ ok: true });
    })
  )
);

api.post("/api/spaces", (c) =>
  respond(
    Effect.gen(function* () {
      const person = yield* account(c.req.raw.headers);
      const { name } = yield* json(c.req.raw);
      const created = yield* createSpace(person.id, name);

      if (!created) {
        return yield* Effect.fail(
          new Problem({ status: 409, code: "duplicate" })
        );
      }

      return Response.json({ id: created.id });
    })
  )
);

const workspace = "/api/spaces/:space";

const collection = `${workspace}/documents` as const;

api.get(`${workspace}/members`, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      return Response.json(yield* listMembers(grant));
    })
  )
);

api.post(`${workspace}/members`, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      const body = yield* json(c.req.raw);
      return Response.json(yield* inviteMember(grant, body));
    })
  )
);

api.get(collection, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      return yield* list(grant, c.req.query("q") ?? "");
    })
  )
);

api.post(collection, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      const data = yield* Effect.tryPromise({
        try: () => c.req.raw.formData(),
        catch: () => invalid,
      });
      return yield* upload(grant, data.get("file"), limit);
    })
  )
);

const documentPath = `${collection}/:doc` as const;

api.post(`${documentPath}/delete`, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      return yield* deleteDocument(grant, c.req.param("doc"));
    })
  )
);

api.post(`${documentPath}/retry`, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      return yield* retryDocument(
        grant,
        c.req.param("doc"),
        c.req.query("mode")
      );
    })
  )
);

api.get(`${documentPath}/detail`, (c) =>
  respond(
    Effect.gen(function* () {
      const grant = yield* access(c.req.raw.headers, c.req.param("space"));
      return yield* getDocumentDetails(grant, c.req.param("doc"));
    })
  )
);

for (const area of ["original", "thumbnail"] as const) {
  api.get(`${documentPath}/${area}`, (c) =>
    respond(
      Effect.gen(function* () {
        const grant = yield* access(c.req.raw.headers, c.req.param("space"));
        return yield* downloadDocument(grant, c.req.param("doc"), area);
      })
    )
  );
}
