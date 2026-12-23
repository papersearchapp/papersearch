import { registerUserEmailPassword } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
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
  .handler(({ context, data: { email, name, password } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const { headers, status } = yield* registerUserEmailPassword({
          email,
          password,
          name,
        });

        forwardCookies(headers.getSetCookie());

        return {
          status,
          success: true,
        };
      }).pipe(
        Effect.catchTags({
          AuthenticationRateLimited: () =>
            Effect.succeed({ error: "tooManyAttempts" as const }),
          AuthenticationUnavailable: () =>
            Effect.succeed({ error: "serviceUnavailable" as const }),
          InvalidCredentials: () =>
            Effect.succeed({
              error: "failure" as const,
            }),
        })
      ),
      { signal: getRequest().signal }
    )
  );
