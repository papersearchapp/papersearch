import { Identity } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { runtime } from "../../runtime.server";

export const isMfaOptional = createServerFn({ method: "GET" }).handler(() =>
  runtime.runPromise(
    Effect.gen(function* () {
      const { mfa } = yield* Identity;
      return mfa === "optional";
    })
  )
);
