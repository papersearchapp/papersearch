import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { IdentityLive } from "@papersearch/auth";
import { SmtpTransportLive } from "@papersearch/mail";
import { RateLimit } from "@papersearch/ratelimit";
import * as server from "@tanstack/react-start/server";
import { ConfigProvider, Effect, Layer, ManagedRuntime } from "effect";
import { rateLimitMiddleware } from "../src/lib/middleware";
import { runtime } from "../src/lib/runtime.server";

afterEach(() => {
  mock.restore();
});

function setup(consume: typeof RateLimit.Service.consume) {
  const settings = ConfigProvider.layer(
    ConfigProvider.fromEnvRecord({
      PUBLIC_URL: "https://library.example.org",
      AUTH_SECRET: crypto.randomUUID(),
      DATABASE_URL: "postgres://localhost/unused",
    })
  );

  const testRuntime = ManagedRuntime.make(
    Layer.merge(IdentityLive, Layer.succeed(RateLimit, { consume })).pipe(
      Layer.provide(SmtpTransportLive),
      Layer.provide(settings)
    )
  );

  spyOn(runtime, "runPromise").mockImplementation(
    testRuntime.runPromise as typeof runtime.runPromise
  );
  spyOn(server, "setResponseHeader").mockImplementation(() => undefined);
  const request = spyOn(server, "getRequest");

  return async (
    operation: "login" | "register" | "verifyMfa",
    email?: string,
    headers?: HeadersInit
  ) => {
    request.mockReturnValue(
      new Request("https://library.example.org", { headers })
    );

    const middleware = rateLimitMiddleware(operation).options.server;

    if (!middleware) {
      throw new Error("Missing server middleware");
    }

    const { context } = await middleware({
      data: { email },
      next: async (options: unknown) => options,
    } as unknown as Parameters<typeof middleware>[0]);

    return Effect.runPromise(Effect.result(context.rateLimit));
  };
}

test("dashboard limits separate operations, normalize private subjects and ignore untrusted IPs", async () => {
  const keys: string[] = [];

  const attempt = setup(({ key }) => {
    keys.push(key);

    return Effect.succeed({
      allowed: keys.length <= 6,
      remaining: 0,
      resetAfterMs: 1501,
    });
  });

  const email = "Test@example.org";

  await attempt("login", email, { "x-real-ip": "192.0.2.1" });
  await attempt("login", email.toLowerCase());
  await attempt("register", email);

  expect(await attempt("login", email)).toMatchObject({
    failure: { _tag: "AuthenticationRateLimited", retryAfter: 2 },
  });
  expect(keys.slice(0, 2)).toEqual(keys.slice(2, 4));
  expect(keys[1]).not.toBe(keys[5]);

  for (const key of keys) {
    expect(key).toMatch(/^auth:(login|register):[a-f0-9]{64}$/u);
  }
});

test("an unavailable limiter fails closed without disclosing infrastructure errors", async () => {
  const attempt = setup(() => Effect.never);

  expect(await attempt("verifyMfa")).toMatchObject({
    failure: { _tag: "AuthenticationUnavailable" },
  });
});
