import { isMfaSessionFresh } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/middleware";

export const checkSessionAgeForMFA = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context: { session } }) => {
    if (!isMfaSessionFresh(session.createdAt)) {
      return {
        status: "session_too_old",
      } as const;
    }

    return {
      status: "session_valid",
    } as const;
  });
