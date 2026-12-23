import { Identity, verifyUserMfaCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import { runtime } from "../../runtime.server";

export const verifyMfa = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("verifyMfa")])
  .validator(
    z.object({
      code: z.string().min(1).max(64),
      method: z.enum(["totp", "backup"]),
    })
  )
  .handler(({ context, data }) => {
    const request = getRequest();
    return runtime.runPromise(
      context.rateLimit.pipe(
        Effect.andThen(Identity),
        Effect.flatMap((identity) => identity.lookupSession(request.headers)),
        Effect.flatMap((active) =>
          verifyUserMfaCode({ ...data, active, headers: request.headers })
        ),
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
              case "InvalidMfaCode":
                return { status: "failed", reason: "mfa.invalid" } as const;
              default:
                return {
                  status: "failed",
                  reason: "errors.serviceUnavailable",
                } as const;
            }
          },
          onSuccess: ({ headers }) => {
            forwardCookies(headers.getSetCookie());
            return { status: "authenticated" } as const;
          },
        })
      ),
      { signal: request.signal }
    );
  });
