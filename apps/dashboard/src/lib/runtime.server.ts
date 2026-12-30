import { IdentityLive } from "@pilot/auth";
import { DatabaseLive } from "@pilot/db";
import { SmtpTransportLive } from "@pilot/mail";
import { RateLimitLive } from "@pilot/ratelimit";
import { telemetry } from "@pilot/telemetry";
import { Layer, ManagedRuntime } from "effect";

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(IdentityLive, RateLimitLive).pipe(
    Layer.provideMerge(SmtpTransportLive),
    Layer.provideMerge(DatabaseLive),
    Layer.provideMerge(telemetry("dashboard"))
  )
);
