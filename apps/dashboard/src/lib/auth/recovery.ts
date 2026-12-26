import { completeReset, Identity, requestReset } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

export const recoveryEnabled = createServerFn({ method: "GET" }).handler(
  (): Promise<ApiResult<boolean>> =>
    runtime.runPromise(
      Effect.map(
        Identity,
        (identity) => ({ ok: true, value: identity.recovery }) as const
      ),
      {
        signal: getRequest().signal,
      }
    )
);

export const requestPasswordReset = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("requestReset")])
  .validator(
    z.object({
      email: z
        .string()
        .trim()
        .max(254)
        .regex(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u),
    })
  )
  .handler(
    ({ data, context }): Promise<ApiResult<true>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          yield* requestReset(data.email);
        }).pipe(
          Effect.match({
            onSuccess: () => ({ ok: true, value: true }) as const,
            onFailure: (error) => {
              if (error._tag === "AuthenticationRateLimited") {
                return { ok: false, reason: "tooManyAttempts" } as const;
              }

              return { ok: false, reason: "serviceUnavailable" } as const;
            },
          })
        ),
        { signal: getRequest().signal }
      )
  );

export const resetPassword = createServerFn({ method: "POST" })
  .middleware([rateLimitMiddleware("reset")])
  .validator(
    z.object({
      token: z.string().min(1).max(4096),
      newPassword: z.string().min(12).max(128),
    })
  )
  .handler(
    ({ data, context }): Promise<ApiResult<true>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          yield* completeReset(data);
        }).pipe(
          Effect.match({
            onSuccess: () => ({ ok: true, value: true }) as const,
            onFailure: (error) => {
              if (error._tag === "AuthenticationRateLimited") {
                return { ok: false, reason: "tooManyAttempts" } as const;
              }

              if (error._tag === "InvalidCredentials") {
                return { ok: false, reason: "failure" } as const;
              }

              return { ok: false, reason: "serviceUnavailable" } as const;
            },
          })
        ),
        { signal: getRequest().signal }
      )
  );
