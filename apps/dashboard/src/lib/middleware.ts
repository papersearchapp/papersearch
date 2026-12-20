import { requireSession } from "@papersearch/auth";
import { redirect } from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runtime } from "./runtime.server";

export const authMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const request = getRequest();
    setResponseHeader("Cache-Control", "private, no-store");

    const result = await runtime.runPromise(
      requireSession(request.headers).pipe(
        Effect.match({
          onFailure: (error) => error._tag,
          onSuccess: (user) => user,
        })
      ),
      { signal: request.signal }
    );

    switch (result) {
      case "InvalidCredentials":
        throw redirect({ to: "/auth/login", search: { failed: undefined } });
      case "UserNotVerified":
        throw redirect({ to: "/auth/verify" });
      case "MfaRequired":
        throw redirect({ to: "/auth/mfa/setup" });
      case "SessionLookupFailed":
        throw new Response("Session unavailable", { status: 503 });
      default:
        return next({ context: { user: result } });
    }
  }
);
