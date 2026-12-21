import { loginUserEmailPassword, loginUserGoogle } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import {
  appendResponseHeader,
  setResponseHeader,
} from "@tanstack/react-start/server";
import { Effect } from "effect";
import { credentials } from "@/lib/auth/credentials";
import { runtime } from "../runtime.server";

export const loginEmail = createServerFn({
  method: "POST",
})
  .validator(credentials)
  .handler(({ data: { email, password } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { headers, status } = yield* loginUserEmailPassword({
          email,
          password,
          remember: true,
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
          UserNotVerified: () =>
            Effect.succeed({ status: "email_verification_required" as const }),
          InvalidCredentials: () =>
            Effect.succeed({
              error: "Invalid email or password",
            }),
        })
      )
    )
  );

export const loginSocial = createServerFn({ method: "POST" }).handler(() =>
  runtime.runPromise(
    Effect.gen(function* () {
      setResponseHeader("Cache-Control", "private, no-store");
      const { headers, url } = yield* loginUserGoogle();

      for (const cookie of headers.getSetCookie()) {
        appendResponseHeader("Set-Cookie", cookie);
      }

      return { ok: true as const, value: { url } };
    }).pipe(
      Effect.catchTags({
        GoogleLoginDisabled: () => Effect.succeed({ ok: false as const }),
        GoogleLoginFailed: () => Effect.succeed({ ok: false as const }),
      })
    )
  )
);
