import { Identity, verifyUserMfaCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../../runtime.server";

export const verifyMfa = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("verifyMfa")])
  .validator(
    z.object({
      code: z.string().min(1).max(64),
      method: z.enum(["totp", "backup"]),
    })
  )
  .handler(
    ({
      context,
      data,
    }): Promise<ApiResult<{ status: "authenticated" | "session_too_old" }>> => {
      const request = getRequest();

      return runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const identity = yield* Identity;
          const active = yield* identity.lookupSession(request.headers);

          return yield* verifyUserMfaCode({
            ...data,
            active,
            headers: request.headers,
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
                case "InvalidMfaCode":
                  return { ok: false, reason: "invalidMfa" } as const;
                default:
                  return { ok: false, reason: "serviceUnavailable" } as const;
              }
            },
            onSuccess: ({ headers }) => {
              forwardCookies(headers.getSetCookie());
              return { ok: true, value: { status: "authenticated" } } as const;
            },
          })
        ),
        { signal: request.signal }
      );
    }
  );
