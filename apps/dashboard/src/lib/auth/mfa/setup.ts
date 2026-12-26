import { regenerateUserMfaBackupCodes, setupUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { forwardCookies } from "@/lib/auth/cookies.server";
import { rateLimitMiddleware, verifiedMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../../runtime.server";

export type MfaSetup =
  | { status: "session_too_old" }
  | {
      status: "mfa_verification_required";
      totpURI: string;
      backupCodes: string[];
    }
  | { status: "backup_codes_regenerated"; backupCodes: string[] };

export const manageMfa = createServerFn({ method: "POST" })
  .middleware([verifiedMiddleware, rateLimitMiddleware("manageMfa")])
  .validator(
    z.object({
      password: z.string().min(1).max(128).optional(),
      code: z
        .string()
        .regex(/^\d{6}$/u)
        .optional(),
      action: z.enum(["setup", "regenerate"]),
    })
  )
  .handler(({ context, data }): Promise<ApiResult<MfaSetup>> => {
    const request = getRequest();

    return runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const input = {
          ...data,
          headers: request.headers,
          user: context.user,
          session: context.session,
        };

        const operation = {
          setup: setupUserMfa,
          regenerate: regenerateUserMfaBackupCodes,
        }[data.action];

        const { headers, ...result } = yield* operation(input);

        forwardCookies(headers.getSetCookie());

        return result;
      }).pipe(
        Effect.match({
          onSuccess: (value) => ({ ok: true, value }) as const,
          onFailure: (error) => {
            switch (error._tag) {
              case "SessionAgeError":
                return {
                  ok: true,
                  value: { status: "session_too_old" },
                } as const;
              case "AuthenticationRateLimited":
                return { ok: false, reason: "tooManyAttempts" } as const;
              case "InvalidCredentials":
                return { ok: false, reason: "invalidLogin" } as const;
              case "ExistingFactorRequired":
              case "InvalidMfaCode":
                return { ok: false, reason: "invalidMfa" } as const;
              default:
                return { ok: false, reason: "serviceUnavailable" } as const;
            }
          },
        })
      ),
      { signal: request.signal }
    );
  });
