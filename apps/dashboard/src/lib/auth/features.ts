import { Identity } from "@pilot/auth";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runtime } from "@/lib/runtime.server";

export const authFeatures = createServerFn({ method: "GET" }).handler(() =>
  runtime.runPromise(
    Effect.map(Identity, (identity) => ({
      mfa: identity.mfa !== "disabled",
      verification: identity.requireEmailVerification,
      recovery: identity.recovery,
    })),
    { signal: getRequest().signal }
  )
);

export function requireAuthFeature(
  feature: keyof Awaited<ReturnType<typeof authFeatures>>
) {
  return async ({ abortController }: { abortController: AbortController }) => {
    const features = await authFeatures({ signal: abortController.signal });

    if (!features[feature]) {
      throw notFound();
    }
  };
}
