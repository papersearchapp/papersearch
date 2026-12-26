import { isMfaSessionFresh } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { verifiedMiddleware } from "@/lib/middleware";
import type { ApiResult } from "@/lib/result";

export const checkSessionAgeForMFA = createServerFn({ method: "GET" })
  .middleware([verifiedMiddleware])
  .handler(
    ({
      context: { session },
    }): ApiResult<{ status: "session_valid" | "session_too_old" }> => ({
      ok: true,
      value: {
        status: isMfaSessionFresh(session.createdAt)
          ? "session_valid"
          : "session_too_old",
      },
    })
  );
