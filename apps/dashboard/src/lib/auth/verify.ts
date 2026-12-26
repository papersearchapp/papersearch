import { verifyUserEmailCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

export const verifyEmail = createServerFn({
  method: "POST",
})
  .middleware([rateLimitMiddleware("verifyEmail")])
  .validator(z.object({ token: z.string().min(1).max(4096) }))
  .handler(
    async ({ context, data }): Promise<ApiResult<{ status: "verified" }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { headers, status } = yield* verifyUserEmailCode(data);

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
            InvalidEmailCode: () =>
              Effect.succeed({ ok: false, reason: "failure" } as const),
            EmailVerificationFailed: () =>
              Effect.succeed({
                ok: false,
                reason: "serviceUnavailable",
              } as const),
          })
        ),
        { signal: getRequest().signal }
      )
  );
