import { registerUserEmailPassword } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

export const registration = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .regex(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(128),
});

export const registerEmail = createServerFn({
  method: "POST",
})
  .middleware([rateLimitMiddleware("register")])
  .validator(registration)
  .handler(
    ({
      context,
      data: { email, name, password },
    }): Promise<
      ApiResult<{
        status:
          | "registered"
          | "mfa_setup_required"
          | "email_verification_required";
      }>
    > =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { headers, status } = yield* registerUserEmailPassword({
            email,
            password,
            name,
          });

          forwardCookies(headers.getSetCookie());

          return { ok: true, value: { status } } as const;
        }).pipe(
          Effect.catchTags({
            AuthenticationRateLimited: () =>
              Effect.succeed({ ok: false, reason: "tooManyAttempts" } as const),
            AuthenticationUnavailable: () =>
              Effect.succeed({
                ok: false,
                reason: "serviceUnavailable",
              } as const),
            InvalidCredentials: () =>
              Effect.succeed({ ok: false, reason: "failure" } as const),
          })
        ),
        { signal: getRequest().signal }
      )
  );
