import { IdentityLive } from "@papersearch/auth";
import { SmtpTransportLive } from "@papersearch/mail";
import { telemetry, withinRequest } from "@papersearch/telemetry";
import {
  appendResponseHeader,
  getRequest,
  setResponseHeader,
} from "@tanstack/react-start/server";
import type { Schema } from "effect";
import { Effect, Layer, ManagedRuntime } from "effect";
import type { Body } from "./api.server";
import { DashboardApi, DashboardApiLive } from "./api.server";
import { handleAuth } from "./auth/handler.server";
import type { ApiResult } from "./result";

export const runtime = ManagedRuntime.make(
  Layer.merge(IdentityLive, DashboardApiLive).pipe(
    Layer.provideMerge(SmtpTransportLive),
    Layer.provideMerge(telemetry("dashboard"))
  )
);

export function callApi<T>(
  path: string,
  schema: Schema.Decoder<T>,
  body?: Body
): Promise<ApiResult<T>> {
  const request = getRequest();
  setResponseHeader("Cache-Control", "private, no-store");
  return runtime.runPromise(
    Effect.gen(function* () {
      const api = yield* DashboardApi;
      const { value, cookies } = yield* api(
        handleAuth,
        request.headers,
        path,
        schema,
        body
      );
      for (const cookie of cookies) {
        appendResponseHeader("Set-Cookie", cookie);
      }
      return value;
    }).pipe(
      Effect.match({
        onSuccess: (value) => ({ ok: true as const, value }),
        onFailure: ({ reason }) => ({ ok: false, reason }) as const,
      }),
      withinRequest
    ),
    { signal: request.signal }
  );
}
