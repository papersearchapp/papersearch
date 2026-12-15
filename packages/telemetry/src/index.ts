import { OtelLogger, OtelTracer, Resource } from "@effect/opentelemetry";
import { layerTracerProvider } from "@effect/opentelemetry/NodeSdk";
import { SpanStatusCode } from "@opentelemetry/api";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import type { ReadWriteLogRecord } from "@opentelemetry/sdk-logs";
import { BatchLogRecordProcessor } from "@opentelemetry/sdk-logs";
import {
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import type { SpanProcessor } from "@opentelemetry/sdk-trace";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace";
import { Config, Effect, Layer, Logger, Redacted, References } from "effect";
import { correlation, events, safeAttributes, safeSpan } from "./privacy";

export { httpRequest, withinRequest } from "./request";

class SafeLogs extends BatchLogRecordProcessor {
  override onEmit(record: ReadWriteLogRecord) {
    if (typeof record.body !== "string" || !events.has(record.body)) {
      return;
    }
    const attributes = safeAttributes(record.attributes);
    for (const key of Object.keys(record.attributes)) {
      if (!Reflect.deleteProperty(record.attributes, key)) {
        return;
      }
    }
    record.eventName = undefined;
    if (record.spanContext) {
      record.spanContext = correlation(record.spanContext);
    }
    record.setAttributes(attributes);
    super.onEmit(record);
  }
}

const localLogger = Logger.layer([
  Logger.make(({ message, logLevel }) => {
    const event =
      Array.isArray(message) && message.length === 1 ? message[0] : message;
    if (typeof event === "string" && events.has(event)) {
      console.info(JSON.stringify({ level: logLevel, event }));
    }
  }),
]);

type Service = "api" | "dashboard" | "worker";

export const telemetry = (service: Service) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const enabled = yield* Config.Boolean("TELEMETRY").pipe(
        Config.withDefault(true)
      );
      if (!enabled) {
        return Layer.merge(
          Logger.layer([]),
          Layer.succeed(References.TracerEnabled, false)
        );
      }

      const endpoint = yield* Config.String("OTEL_EXPORTER_OTLP_ENDPOINT").pipe(
        Config.withDefault("")
      );
      const key = yield* Config.Redacted("CLICKSTACK_API_KEY").pipe(
        Config.withDefault(Redacted.make(""))
      );
      // Only the local Docker collector and a loopback listener may receive the key.
      if (
        !(
          /^http:\/\/(?:127\.0\.0\.1|clickstack):[1-9]\d{0,4}$/u.test(
            endpoint
          ) &&
          URL.canParse(endpoint) &&
          /^[a-f0-9]{64}$/u.test(Redacted.value(key))
        )
      ) {
        return localLogger;
      }
      const options = (signal: string) => ({
        url: `${endpoint}/v1/${signal}`,
        headers: { authorization: Redacted.value(key) },
        timeoutMillis: 2000,
      });

      const serviceName = `papersearch-${service}`;
      const resource = Resource.layer({ serviceName });
      const logs = OtelLogger.layer({ mergeWithExisting: false }).pipe(
        Layer.provide(
          OtelLogger.layerLoggerProvider(
            new SafeLogs({
              exporter: new OTLPLogExporter(options("logs")),
            })
          )
        )
      );

      const traces = Layer.unwrap(
        Effect.gen(function* () {
          const metadata = yield* Resource.Resource;
          // Use a private meter. Global Effect metrics can carry arbitrary labels.
          const provider = yield* Effect.acquireRelease(
            Effect.sync(
              () =>
                new MeterProvider({
                  resource: metadata,
                  readers: [
                    new PeriodicExportingMetricReader({
                      exporter: new OTLPMetricExporter(options("metrics")),
                      exportIntervalMillis: 30_000,
                      exportTimeoutMillis: 3000,
                    }),
                  ],
                })
            ),
            // A collector outage must not prevent service shutdown.
            (meters) =>
              Effect.tryPromise(() =>
                meters.shutdown({ timeoutMillis: 3000 })
              ).pipe(Effect.ignore)
          );
          const meter = provider.getMeter("papersearch");
          const duration = meter.createHistogram(
            "papersearch.operation.duration",
            { unit: "ms" }
          );
          const batch = new BatchSpanProcessor({
            exporter: new OTLPTraceExporter(options("traces")),
            scheduledDelayMillis: 2000,
          });
          const processor: SpanProcessor = {
            onStart: () => undefined,
            onEnd(raw) {
              const span = safeSpan(raw);
              if (!span) {
                return;
              }
              const [seconds, nanos] = span.duration;
              duration.record(seconds * 1000 + nanos / 1_000_000, {
                operation: span.name,
                outcome:
                  span.status.code === SpanStatusCode.ERROR ? "error" : "ok",
                ...span.attributes,
              });
              batch.onEnd(span);
            },
            forceFlush: () => batch.forceFlush(),
            shutdown: () => batch.shutdown(),
          };
          return OtelTracer.layerWithoutOtelTracer.pipe(
            Layer.provide(OtelTracer.layerTracer),
            Layer.provide(
              layerTracerProvider(processor, {
                spanLimits: { eventCountLimit: 0, linkCountLimit: 0 },
              })
            )
          );
        })
      );
      return Layer.merge(logs, traces).pipe(Layer.provide(resource));
    })
  );
