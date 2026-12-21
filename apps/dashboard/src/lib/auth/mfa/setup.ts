import {
  Identity,
  regenerateUserMfaBackupCodes,
  setupUserMfa,
} from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { runtime } from "../../runtime.server";
import { forwardCookies } from "./cookies.server";

export const manageMfa = createServerFn({ method: "POST" })
  .validator(
    z.object({
      password: z.string().min(1).optional(),
      action: z.enum(["setup", "regenerate"]),
    })
  )
  .handler(({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");

    const request = getRequest();

    return runtime.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        const { user } = yield* identity.session(request.headers);

        if (
          !user ||
          (identity.requireEmailVerification && !user.emailVerified)
        ) {
          return null;
        }

        const input = { headers: request.headers, password: data.password };

        const operation = {
          setup: setupUserMfa,
          regenerate: regenerateUserMfaBackupCodes,
        }[data.action];

        const { headers, ...result } = yield* operation(input);

        forwardCookies(headers);

        return result;
      }).pipe(
        Effect.catchTag("SessionAgeError", () =>
          Effect.succeed({ status: "session_too_old" as const })
        ),
        Effect.orElseSucceed(() => null)
      ),
      { signal: request.signal }
    );
  });
