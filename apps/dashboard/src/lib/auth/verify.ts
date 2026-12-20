import { verifyUserEmailCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { appendResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { runtime } from "../runtime.server";

export const verifyEmail = createServerFn({
  method: "POST",
})
  .validator(
    z.object({
      token: z.string().min(1, "Token is required"),
    })
  )
  .handler(async ({ data: { token } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { headers, status } = yield* verifyUserEmailCode({
          token,
        });

        for (const cookie of headers.getSetCookie()) {
          appendResponseHeader("Set-Cookie", cookie);
        }

        return {
          status,
          success: true,
        };
      }).pipe(
        Effect.catchTags({
          InvalidEmailCode: () =>
            Effect.succeed({ status: "invalid_code", success: false }),
          EmailVerificationFailed: () =>
            Effect.succeed({ status: "server_error", success: false }),
        })
      )
    )
  );
