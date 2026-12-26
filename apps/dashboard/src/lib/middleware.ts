import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import {
  AuthenticationUnavailable,
  Identity,
  identityFailure,
  requiresEnrollment,
} from "@papersearch/auth";
import { RateLimit } from "@papersearch/ratelimit";
import { redirect } from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { AuthenticationRateLimited } from "@/error";
import { runtime } from "./runtime.server";

// Enrollment must be reachable before a required factor has been set up.
export const verifiedMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const request = getRequest();

    setResponseHeader("Cache-Control", "private, no-store");

    const { identity, result } = await runtime.runPromise(
      Effect.gen(function* () {
        const service = yield* Identity;
        const lookup = yield* Effect.result(
          service.lookupSession(request.headers)
        );

        return { identity: service, result: lookup };
      }),
      { signal: request.signal }
    );

    if (result._tag === "Failure") {
      throw new Response("Session unavailable", { status: 503 });
    }

    const { user, session } = result.success;

    if (!(user && session)) {
      throw redirect({ to: "/auth/login", search: { failed: undefined } });
    }

    if (identityFailure(user, identity)) {
      throw redirect({ to: "/auth/verify" });
    }

    return next({
      context: {
        user,
        session,
        needsEnrollment: requiresEnrollment(user, identity.mfa),
      },
    });
  }
);

export const authMiddleware = createMiddleware({ type: "function" })
  .middleware([verifiedMiddleware])
  .server(({ context, next }) => {
    if (context.needsEnrollment) {
      throw redirect({ to: "/auth/mfa/setup" });
    }

    return next();
  });

const limits = {
  login: [5, 60],
  register: [5, 300],
  google: [10, 60],
  verifyEmail: [10, 60],
  requestReset: [3, 300],
  reset: [5, 300],
  verifyMfa: [5, 60],
  setup: [5, 300],
  disable: [5, 300],
  regenerate: [5, 300],

  // Workspace operations
  createWorkspace: [5, 60],
  inviteMember: [10, 60],
  joinWorkspace: [10, 60],
  listMembers: [10, 60],

  // Document operations
  // Active uploads poll the list once per second.
  listDocuments: [120, 60],
  documentDetails: [120, 60],
  uploadDocument: [30, 60],
  retryDocument: [30, 60],
  deleteDocument: [30, 60],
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
