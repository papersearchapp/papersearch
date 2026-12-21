import {
  Identity,
  IdentityLive,
  InvalidCredentials,
  identityFailure,
  MfaRequired,
  requiresEnrollment,
} from "@papersearch/auth";
import { SmtpTransportLive } from "@papersearch/mail";
import { RateLimitLive } from "@papersearch/ratelimit";
import { telemetry, withinRequest } from "@papersearch/telemetry";
import {
  appendResponseHeader,
  getRequest,
  setResponseHeader,
} from "@tanstack/react-start/server";
import type { Schema } from "effect";
import { Effect, Layer, ManagedRuntime } from "effect";
import type { Body, WorkspacePath } from "./api.server";
import { DashboardApi, DashboardApiLive } from "./api.server";
import type { ApiResult } from "./result";

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(IdentityLive, RateLimitLive).pipe(
    Layer.provideMerge(SmtpTransportLive),
    Layer.provideMerge(telemetry("dashboard"))
  )
);

export type SessionMode = "workspace" | "verified";

export const requireSession = Effect.fn("Auth/RequireSession")(function* (
  headers: Headers,
  mode: SessionMode
) {
  const identity = yield* Identity;
  const { user, session } = yield* identity.lookupSession(headers);
  const failure = identityFailure(user, identity);

  if (failure) {
    return yield* failure;
  }

  if (!(user && session)) {
    return yield* new InvalidCredentials();
  }

  if (mode === "workspace" && requiresEnrollment(user, identity.mfa)) {
    return yield* new MfaRequired();
  }

  return { user, session };
});

export function forwardCookies(cookies: string[]) {
  for (const cookie of cookies) {
    appendResponseHeader("Set-Cookie", cookie);
  }
}

export function callApi<T>(
  path: WorkspacePath,
  schema: Schema.Decoder<T>,
  body?: Body
): Promise<ApiResult<T>> {
  const request = getRequest();
  setResponseHeader("Cache-Control", "private, no-store");
  return runtime.runPromise(
    Effect.gen(function* () {
      const api = yield* DashboardApi;
      const { value, cookies } = yield* api(
        request.headers,
        path,
        schema,
        body
      );

      forwardCookies(cookies);

      return value;
    }).pipe(
      Effect.provide(DashboardApiLive),
      Effect.match({
        onSuccess: (value) => ({ ok: true as const, value }),
        onFailure: ({ reason }) => ({ ok: false, reason }) as const,
      }),
      withinRequest
    ),
    { signal: request.signal }
  );
}
