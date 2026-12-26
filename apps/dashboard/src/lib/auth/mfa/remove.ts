import { disableUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { authMiddleware, rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../../runtime.server";

export const removeMfa = createServerFn({ method: "POST" })
  .middleware([authMiddleware, rateLimitMiddleware("disable")])
  .validator(
    z.object({
      password: z.string().min(1).max(128).optional(),
      code: z
        .string()
        .regex(/^\d{6}$/u)
        .optional(),
    })
  )
  .handler(
    ({
      context,
      data,
    }): Promise<
      ApiResult<{ status: "mfa_disabled" } | { status: "session_too_old" }>
    > => {
      const request = getRequest();

      return runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          return yield* disableUserMfa({
            ...data,
            headers: request.headers,
            user: context.user,
            session: context.session,
          });
        }).pipe(
          Effect.match({
            onFailure: (error) => {
              switch (error._tag) {
                case "SessionAgeError":
                  return {
                    ok: true,
                    value: { status: "session_too_old" },
                  } as const;
                case "AuthenticationRateLimited":
                  return { ok: false, reason: "tooManyAttempts" } as const;
                case "InvalidCredentials":
                  return { ok: false, reason: "invalidLogin" } as const;
                case "ExistingFactorRequired":
                case "InvalidMfaCode":
                  return { ok: false, reason: "invalidMfa" } as const;
                default:
                  return { ok: false, reason: "serviceUnavailable" } as const;
              }
            },
            onSuccess: ({ headers, status }) => {
              forwardCookies(headers.getSetCookie());
              return { ok: true, value: { status } } as const;
            },
          })
        ),
        { signal: request.signal }
      );
    }
  );
