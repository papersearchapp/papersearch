import { Identity } from "@papersearch/auth";
import { withinRequest } from "@papersearch/telemetry";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { runtime } from "../runtime.server";

export const getSession = createServerFn({ method: "GET" })
  .validator(z.undefined())
  .handler(() =>
    runtime.runPromise(
      Effect.gen(function* () {
        setResponseHeader("Cache-Control", "private, no-store");
        const { session, recovery, profile } = yield* Identity;
        const user = yield* session(getRequest().headers);
        return { profile: user ? yield* profile(user) : null, recovery };
      }).pipe(
        Effect.tapError(() => Effect.logError("Session lookup failed")),
        Effect.withSpan("Dashboard.session"),
        withinRequest
      ),
      { signal: getRequest().signal }
    )
  );
