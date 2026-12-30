import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { AuthenticationUnavailable, Identity } from "@pilot/auth";
import { RateLimit } from "@pilot/ratelimit";
import { redirect } from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { AuthenticationRateLimited } from "@/error";
import { runtime } from "./runtime.server";
import { requireSession } from "./session.server";
import { checkWorkspace } from "./space.server";

function sessionMiddleware(mode: "account" | "verified") {
  return createMiddleware({ type: "function" }).server(async ({ next }) => {
    const request = getRequest();

    setResponseHeader("Cache-Control", "private, no-store");

    const result = await runtime.runPromise(
      Effect.result(requireSession(request.headers, mode)),
      { signal: request.signal }
    );

    if (result._tag === "Success") {
      return next({ context: result.success });
    }

    switch (result.failure._tag) {
      case "InvalidCredentials":
        throw redirect({ to: "/auth/login", search: { failed: undefined } });
      case "UserNotVerified":
        throw redirect({ to: "/auth/verify" });
      case "MfaRequired":
        throw redirect({ to: "/auth/mfa/setup" });
      default:
        throw new Response("Session unavailable", { status: 503 });
    }
  });
}

export const verifiedMiddleware = sessionMiddleware("verified");
export const authMiddleware = sessionMiddleware("account");

export const spaceMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .validator(z.looseObject({ spaceId: z.uuid() }))
  .server(async ({ context, data, next }) => {
    const request = getRequest();

    const result = await runtime.runPromise(
      Effect.result(
        checkWorkspace({ spaceId: data.spaceId, userId: context.user.id })
      ),
      { signal: request.signal }
    );

    if (result._tag === "Success") {
      return next({ context: { space: result.success } });
    }

    if (result.failure._tag === "WorkspaceNotFoundError") {
      throw new Response("Space not found", { status: 404 });
    }

    throw new Response("Space unavailable", { status: 503 });
  });

const limits = {
  login: [5, 60],
  register: [5, 300],
  social: [10, 60],
  verifyEmail: [10, 60],
  requestReset: [3, 300],
  reset: [5, 300],
  verifyMfa: [5, 60],
  setup: [5, 300],
  disable: [5, 300],
  regenerate: [5, 300],

  // Document operations
  uploadAttachment: [10, 60],
  listDocuments: [10, 60],
  createChat: [10, 60],
  reply: [15, 60],
  createDocument: [10, 60],
  editDocument: [10, 60],
  removeDocument: [10, 60],
} as const;

const account = z.object({ email: z.string().trim().min(1).max(254) });
const mfaAction = z.object({ action: z.enum(["setup", "regenerate"]) });

export function rateLimitMiddleware(
  operation: keyof typeof limits | "manageMfa"
) {
  return createMiddleware({ type: "function" }).server(
    async ({ data, next }) => {
      const request = getRequest();

      setResponseHeader("Cache-Control", "private, no-store");

      // Function validators run after middleware. Read only the fields used for limits.
      const action =
        operation === "manageMfa" ? mfaAction.parse(data).action : operation;
      const email =
        operation === "login" ||
        operation === "register" ||
        operation === "requestReset"
          ? account.parse(data).email
          : undefined;

      const check = Effect.gen(function* () {
        const limiter = yield* RateLimit;
        const identity = yield* Identity;
        const [limit, seconds] = limits[action];
        const ip = identity.trustProxy
          ? request.headers.get("x-real-ip")
          : null;

        const subjects = [
          {
            value: `ip:${ip && isIP(ip) ? ip : "shared"}`,
            max: email ? limit * 5 : limit,
          },
        ];

        if (email) {
          subjects.push({
            value: `account:${email.toLowerCase()}`,
            max: limit,
          });
        }

        for (const subject of subjects) {
          const digest = createHmac("sha256", identity.auth.options.secret)
            .update(subject.value)
            .digest("hex");

          const result = yield* limiter
            .consume({
              key: `auth:${action}:${digest}`,
              limit: subject.max,
              windowMs: seconds * 1000,
            })
            .pipe(
              Effect.timeout("2 seconds"),
              Effect.mapError(() => new AuthenticationUnavailable())
            );

          if (!result.allowed) {
            yield* Effect.logInfo("auth.rate_limited");
            return yield* new AuthenticationRateLimited({
              retryAfter: Math.ceil(result.resetAfterMs / 1000),
            });
          }
        }
      });

      const outcome = await runtime.runPromise(Effect.result(check), {
        signal: request.signal,
      });

      return next({ context: { rateLimit: Effect.fromResult(outcome) } });
    }
  );
}
