import { logout } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { forwardCookies } from "@/lib/auth/cookies.server";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

// Sign-out must also work during enrollment and limiter outages.
export const signOut = createServerFn({ method: "POST" }).handler(
  (): Promise<ApiResult<true>> => {
    const request = getRequest();
    setResponseHeader("Cache-Control", "private, no-store");

    return runtime.runPromise(
      logout(request.headers).pipe(
        Effect.match({
          onSuccess: (headers) => {
            forwardCookies(headers.getSetCookie());

            return { ok: true, value: true } as const;
          },
          onFailure: () =>
            ({ ok: false, reason: "serviceUnavailable" }) as const,
        })
      ),
      { signal: request.signal }
    );
  }
);
