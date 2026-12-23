import { verifyUserEmailCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware } from "@/lib/middleware";
import { runtime } from "../runtime.server";

export const verifyEmail = createServerFn({
  method: "POST",
})
  .middleware([rateLimitMiddleware("verifyEmail")])
  .validator(z.object({ token: z.string().min(1).max(4096) }))
  .handler(async ({ context, data }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const { headers, status } = yield* verifyUserEmailCode(data);

        forwardCookies(headers.getSetCookie());

        return {
          status,
          success: true,
        };
      }).pipe(
        Effect.catchTags({
          AuthenticationRateLimited: () =>
            Effect.succeed({ status: "rate_limited", success: false }),
          AuthenticationUnavailable: () =>
            Effect.succeed({ status: "server_error", success: false }),
          InvalidEmailCode: () =>
            Effect.succeed({ status: "invalid_code", success: false }),
          EmailVerificationFailed: () =>
            Effect.succeed({ status: "server_error", success: false }),
        })
      ),
      { signal: getRequest().signal }
    )
  );
