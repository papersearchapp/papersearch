import { Identity } from "@papersearch/auth";
import { withinRequest } from "@papersearch/telemetry";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { authMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const requireSession = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context: { user } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        return yield* identity.profile(user);
      }).pipe(withinRequest),
      { signal: getRequest().signal }
    )
  );

export const recoveryEnabled = createServerFn({ method: "GET" }).handler(() =>
  runtime.runPromise(
    Effect.map(Identity, (identity) => identity.recovery),
    {
      signal: getRequest().signal,
    }
  )
);
