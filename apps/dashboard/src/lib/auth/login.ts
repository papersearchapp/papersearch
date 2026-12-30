import {
  Identity,
  InvalidCredentials,
  identityFailure,
  loginUserEmailPassword,
  loginUserSocial,
} from "@pilot/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

export const credentials = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .regex(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u),
  password: z.string().min(12).max(128),
});

export const loginEmail = createServerFn({
  method: "POST",
})
  .middleware([rateLimitMiddleware("login")])
  .validator(credentials)
  .handler(
    ({
      context,
      data: { email, password },
    }): Promise<
      ApiResult<{
        status:
          | "authenticated"
          | "mfa_required"
          | "mfa_setup_required"
          | "email_verification_required";
      }>
    > =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { headers, status } = yield* loginUserEmailPassword({
            email,
            password,
            remember: true,
          });

          forwardCookies(headers.getSetCookie());

          return { ok: true, value: { status } } as const;
        }).pipe(
          Effect.catchTags({
            UserNotVerified: () =>
              Effect.succeed({
                ok: true,
                value: { status: "email_verification_required" },
              } as const),
            AuthenticationRateLimited: () =>
              Effect.succeed({ ok: false, reason: "tooManyAttempts" } as const),
            AuthenticationUnavailable: () =>
              Effect.succeed({
                ok: false,
                reason: "serviceUnavailable",
              } as const),
            InvalidCredentials: () =>
              Effect.succeed({ ok: false, reason: "invalidLogin" } as const),
          })
        ),
        { signal: getRequest().signal }
      )
  );

export const loginSocial = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("social")])
  .validator(
    z.object({ provider: z.enum(["google", "apple"]), resumeMfa: z.boolean() })
  )
  .handler(
    ({ context, data }): Promise<ApiResult<{ url: string }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          let original: Parameters<typeof loginUserSocial>[1];

          if (data.resumeMfa) {
            const identity = yield* Identity;

            const { user, session } = yield* identity.lookupSession(
              getRequest().headers
            );

            const failure = identityFailure(user, identity);

            if (failure) {
              return yield* failure;
            }

            if (!(user && session)) {
              return yield* new InvalidCredentials();
            }

            original = { user, session };
          }

          const { headers, url } = yield* loginUserSocial(
            data.provider,
            original
          );

          forwardCookies(headers.getSetCookie());

          return { ok: true as const, value: { url } };
        }).pipe(
          Effect.catch((error) =>
            Effect.succeed(
              error._tag === "AuthenticationRateLimited"
                ? ({ ok: false, reason: "tooManyAttempts" } as const)
                : ({ ok: false, reason: "serviceUnavailable" } as const)
            )
          )
        ),
        { signal: getRequest().signal }
      )
  );
