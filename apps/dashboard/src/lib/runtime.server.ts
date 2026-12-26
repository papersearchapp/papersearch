import { IdentityLive } from "@papersearch/auth";
import { BrokerLive } from "@papersearch/bullmq";
import { DatabaseLive } from "@papersearch/db";
import { SmtpTransportLive } from "@papersearch/mail";
import { RateLimitLive } from "@papersearch/ratelimit";
import { StorageLive } from "@papersearch/storage";
import { telemetry } from "@papersearch/telemetry";
import { Layer, ManagedRuntime } from "effect";

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(IdentityLive, RateLimitLive, BrokerLive, StorageLive).pipe(
    Layer.provideMerge(SmtpTransportLive),
    Layer.provideMerge(DatabaseLive),
    Layer.provideMerge(telemetry("dashboard"))
  )
);
