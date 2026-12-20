import { registerUserEmailPassword } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { appendResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { registration } from "@/lib/auth/credentials";
import { runtime } from "../runtime.server";

export const registerEmail = createServerFn({
  method: "POST",
})
  .validator(registration)
  .handler(({ data: { email, name, password } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { headers, status } = yield* registerUserEmailPassword({
          email,
          password,
          name,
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
          InvalidCredentials: () =>
            Effect.succeed({
              error: "Invalid email or password",
            }),
        })
      )
    )
  );
