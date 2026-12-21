import { Identity } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { runtime } from "../runtime.server";

export const socialLoginEnabled = createServerFn({ method: "GET" }).handler(
  () =>
    runtime.runPromise(
      Effect.map(Identity, (identity) => identity.googleEnabled)
    )
);
