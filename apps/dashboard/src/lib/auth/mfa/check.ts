import { Identity, isMfaSessionFresh } from "@pilot/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { verifiedMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../../runtime.server";

export const mfaSettings = createServerFn({ method: "GET" })
  .middleware([verifiedMiddleware])
  .handler(
    async ({
      context: { user, session },
    }): Promise<
      ApiResult<{
        hasPassword: boolean;
        providers: ("google" | "apple")[];
        policy: "disabled" | "required" | "optional";
        enabled: boolean;
        email: string;
        userId: string;
        fresh: boolean;
      }>
    > => {
      const request = getRequest();
      const result = await runtime.runPromise(
        Effect.gen(function* () {
          const identity = yield* Identity;
          const methods = yield* identity.loginMethods(request.headers);
          return {
            ...methods,
            policy: identity.mfa,
            enabled: Boolean(user.twoFactorEnabled),
            email: user.email,
            userId: user.id,
            fresh: isMfaSessionFresh(session.createdAt),
          };
        }).pipe(
          Effect.match({
            onFailure: (error) => error._tag,
            onSuccess: (value) => value,
          })
        ),
        { signal: request.signal }
      );
      switch (result) {
        case "SessionLookupFailed":
          throw new Response("Session unavailable", { status: 503 });
        default:
          return { ok: true, value: result };
      }
    }
  );
