import { IdentityLive } from "@papersearch/auth";
import { DatabaseLive } from "@papersearch/db";
import { SmtpTransportLive } from "@papersearch/mail";
import { RateLimitLive } from "@papersearch/ratelimit";
import { telemetry } from "@papersearch/telemetry";
import { Layer, ManagedRuntime } from "effect";

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(IdentityLive, RateLimitLive).pipe(
    Layer.provideMerge(SmtpTransportLive),
    Layer.provideMerge(DatabaseLive),
    Layer.provideMerge(telemetry("dashboard"))
  )
);
