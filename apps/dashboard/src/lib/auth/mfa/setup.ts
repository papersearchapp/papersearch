import { regenerateUserMfaBackupCodes, setupUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware, verifiedMiddleware } from "@/lib/middleware";
import { runtime } from "../../runtime.server";

export const manageMfa = createServerFn({ method: "POST" })
  .middleware([verifiedMiddleware, rateLimitMiddleware("manageMfa")])
  .validator(
    z.object({
      password: z.string().min(1).max(128).optional(),
      code: z
        .string()
        .regex(/^\d{6}$/u)
        .optional(),
      action: z.enum(["setup", "regenerate"]),
    })
  )
  .handler(({ context, data }) => {
    const request = getRequest();

    return runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const input = {
          ...data,
          headers: request.headers,
          user: context.user,
          session: context.session,
        };

        const operation = {
          setup: setupUserMfa,
          regenerate: regenerateUserMfaBackupCodes,
        }[data.action];

        const { headers, ...result } = yield* operation(input);

        forwardCookies(headers.getSetCookie());

        return result;
      }).pipe(
        Effect.match({
          onSuccess: (value) => value,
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
        })
      ),
      { signal: request.signal }
    );
  });
