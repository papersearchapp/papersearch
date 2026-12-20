import { IdentityLive } from "@papersearch/auth";
import { BrokerLive } from "@papersearch/bullmq";
import { DatabaseLive } from "@papersearch/db";
import { SmtpTransportLive } from "@papersearch/mail";
import { StorageLive } from "@papersearch/storage";
import { telemetry, withinRequest } from "@papersearch/telemetry";
import { Effect, Layer, ManagedRuntime } from "effect";
import { Problem, unavailable } from "./error";

const services = Layer.mergeAll(
  IdentityLive,
  DatabaseLive,
  StorageLive,
  BrokerLive
).pipe(
  Layer.provideMerge(SmtpTransportLive),
  Layer.provideMerge(telemetry("api"))
);

export const runtime = ManagedRuntime.make(services);

export const respond = <E>(
  task: Effect.Effect<Response, E, Layer.Success<typeof services>>
) =>
  runtime.runPromise(
    task.pipe(
      withinRequest,
      Effect.catch((error) => {
        const problem = error instanceof Problem ? error : unavailable;
        return Effect.succeed(
          Response.json({ error: problem.code }, { status: problem.status })
        );
      })
    )
  );
