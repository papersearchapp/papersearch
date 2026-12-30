import { expect, test } from "bun:test";
import {
  Cause,
  ConfigProvider,
  Effect,
  Layer,
  Logger,
  ManagedRuntime,
  References,
} from "effect";
import { httpRequest, telemetry, withinRequest } from "../src";

test("TELEMETRY=false disables logging and tracing even with a valid collector", async () => {
  let requests = 0;
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      requests++;
      return Response.json({});
    },
  });
  const config = ConfigProvider.fromEnvRecord({
    TELEMETRY: "false",
    OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${collector.port}`,
    CLICKSTACK_API_KEY: "a".repeat(64),
  });
  const runtime = ManagedRuntime.make(
    telemetry("dashboard").pipe(
      Layer.provide(Layer.succeed(ConfigProvider.ConfigProvider, config))
    )
  );

  try {
    const response = await runtime.runPromise(
      httpRequest("Dashboard.request", "GET", "/auth/login", async () => {
        await runtime.runPromise(
          Effect.logWarning("Request rejected").pipe(withinRequest)
        );
        return new Response(null, { status: 204 });
      })
    );
    expect(response.status).toBe(204);
    expect(await runtime.runPromise(References.TracerEnabled)).toBe(false);
    expect((await runtime.runPromise(Logger.CurrentLoggers)).size).toBe(0);
  } finally {
    await runtime.dispose();
    await collector.stop(true);
  }
  expect(requests).toBe(0);
});

test("only reviewed fields reach OTLP, including failures, logs and metrics", async () => {
  const marker = "private-document-012345";
  const key = "a".repeat(64);
  const payloads = new Map<string, string>();
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      if (request.headers.get("authorization") !== key) {
        return new Response(null, { status: 401 });
      }
      const path = new URL(request.url).pathname;
      payloads.set(path, (payloads.get(path) ?? "") + (await request.text()));
      return Response.json({});
    },
  });
  const config = ConfigProvider.fromEnvRecord({
    OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${collector.port}`,
    OTEL_RESOURCE_ATTRIBUTES: `secret=${marker}`,
    CLICKSTACK_API_KEY: key,
  });
  const runtime = ManagedRuntime.make(
    telemetry("dashboard").pipe(
      Layer.provide(Layer.succeed(ConfigProvider.ConfigProvider, config))
    )
  );

  try {
    await runtime.runPromise(
      httpRequest("Dashboard.request", "GET", "/auth/login", async () => {
        await runtime.runPromise(
          Effect.gen(function* () {
            yield* Effect.logInfo("auth.login_failed");
            yield* Effect.logError(marker);
            yield* Effect.logWarning(
              "Request rejected",
              Cause.fail(new Error(marker))
            ).pipe(
              Effect.annotateLogs({
                secret: marker,
                "http.route": marker,
                "http.request.method": marker,
              })
            );
            yield* Effect.void.pipe(Effect.withSpan(`Auth/${marker}`));
            yield* Effect.void.pipe(
              Effect.withSpan("Auth/VerifyFactor", {
                attributes: {
                  "auth.factor": "backup",
                  "auth.result": "authenticated",
                  "auth.session": marker,
                  "error.type": marker,
                  code: marker,
                },
              })
            );
            yield* Effect.fail(new Error(marker)).pipe(
              Effect.withSpan("Database.transaction", {
                attributes: { secret: marker, "http.route": marker },
              }),
              Effect.ignore
            );
          }).pipe(withinRequest)
        );
        return new Response(null, { status: 503 });
      })
    );
  } finally {
    await runtime.dispose();
    await collector.stop(true);
  }

  expect(payloads.size).toBe(3);
  for (const body of payloads.values()) {
    expect(body).toContain("pilot-dashboard");
    expect(body).not.toContain(marker);
    expect(body).not.toContain(key);
    expect(body).not.toContain("exception.");
    expect(body).not.toContain("stacktrace");
  }
  const logs = payloads.get("/v1/logs") ?? "";
  const traces = payloads.get("/v1/traces") ?? "";
  expect(logs).toContain("Request failed");
  expect(logs).toContain("Request rejected");
  expect(logs).toContain("auth.login_failed");
  for (const payload of [traces, payloads.get("/v1/metrics")]) {
    expect(payload).toContain("Auth/VerifyFactor");
    expect(payload).toContain("auth.factor");
    expect(payload).toContain("authenticated");
  }

  expect(traces).toContain("Database.transaction");
  expect(traces).toContain("/auth/login");
  expect(traces).toContain("http.response.status_code");
  expect(payloads.get("/v1/metrics")).toContain("pilot.operation.duration");
  const traceIds = (data: string) =>
    new Set(
      Array.from(
        data.matchAll(/"traceId":"([0-9a-f]{32})"/giu),
        (match) => match[1]
      )
    );
  expect(traceIds(traces).size).toBe(1);
  expect(traceIds(logs)).toEqual(traceIds(traces));
});
