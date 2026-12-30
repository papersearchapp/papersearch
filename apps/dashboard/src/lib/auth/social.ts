import { Identity } from "@pilot/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runtime } from "../runtime.server";

export const socialProviders = createServerFn({ method: "GET" }).handler(() =>
  runtime.runPromise(
    Effect.map(Identity, (identity) => identity.providers),
    { signal: getRequest().signal }
  )
);
