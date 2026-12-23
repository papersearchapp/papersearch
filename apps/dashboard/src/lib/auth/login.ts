import {
  Identity,
  InvalidCredentials,
  identityFailure,
  loginUserEmailPassword,
  loginUserGoogle,
} from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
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
  .handler(({ context, data: { email, password } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const { headers, status } = yield* loginUserEmailPassword({
          email,
          password,
          remember: true,
        });

        forwardCookies(headers.getSetCookie());

        return {
          status,
          success: true,
        };
      }).pipe(
        Effect.catchTags({
          UserNotVerified: () =>
            Effect.succeed({ status: "email_verification_required" as const }),
          AuthenticationRateLimited: () =>
            Effect.succeed({ error: "tooManyAttempts" as const }),
          AuthenticationUnavailable: () =>
            Effect.succeed({ error: "serviceUnavailable" as const }),
          InvalidCredentials: () =>
            Effect.succeed({
              error: "invalidLogin" as const,
            }),
        })
      ),
      { signal: getRequest().signal }
    )
  );

export const loginSocial = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("google")])
  .validator(z.object({ resumeMfa: z.boolean() }))
  .handler(({ context, data }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        let original: Parameters<typeof loginUserGoogle>[0];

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

        const { headers, url } = yield* loginUserGoogle(original);

        forwardCookies(headers.getSetCookie());

        return { ok: true as const, value: { url } };
      }).pipe(
        Effect.catch((error) =>
          Effect.succeed(
            error._tag === "AuthenticationRateLimited"
              ? ({ ok: false, limited: true } as const)
              : ({ ok: false } as const)
          )
        )
      ),
      { signal: getRequest().signal }
    )
  );
