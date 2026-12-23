import { disableUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { authMiddleware, rateLimitMiddleware } from "@/lib/middleware";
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
  .handler(({ context, data }) => {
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
                return { status: "session_too_old" } as const;
              case "AuthenticationRateLimited":
                return {
                  status: "failed",
                  reason: "errors.tooManyAttempts",
                } as const;
              case "InvalidCredentials":
                return {
                  status: "failed",
                  reason: "errors.invalidLogin",
                } as const;
              case "ExistingFactorRequired":
              case "InvalidMfaCode":
                return { status: "failed", reason: "mfa.invalid" } as const;
              default:
                return {
                  status: "failed",
                  reason: "errors.serviceUnavailable",
                } as const;
            }
          },
          onSuccess: ({ headers, status }) => {
            forwardCookies(headers.getSetCookie());
            return { status };
          },
        })
      ),
      { signal: request.signal }
    );
  });
