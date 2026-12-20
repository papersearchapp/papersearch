import { createServerFn } from "@tanstack/react-start";
import { Config, Effect } from "effect";
import { runtime } from "../runtime.server";

export const socialLoginEnabled = createServerFn({
  method: "GET",
}).handler(() =>
  runtime.runPromise(
    Effect.gen(function* () {
      const enabled = yield* Config.Boolean("SOCIAL_LOGIN").pipe(
        Config.withDefault(false)
      );

      return enabled;
    })
  )
);
