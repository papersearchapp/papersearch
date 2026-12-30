import { expect, spyOn, test } from "bun:test";
import { Identity, IdentityLive } from "@pilot/auth";
import { SmtpTransportLive } from "@pilot/mail";
import { ConfigProvider, Effect, Layer, ManagedRuntime } from "effect";
import { runtime } from "../src/lib/runtime.server";
import { Route } from "../src/routes/api/auth/$";

const origin = "https://pilot.example.org";

test("dashboard handles redirects and native credentials through local identity", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const identity = yield* Identity;

      const local = {
        ...identity,
        auth: {
          ...identity.auth,
          handler: (request: Request) =>
            Promise.resolve(
              new Response(null, {
                headers: { "set-auth-token": "native", location: request.url },
                status: 302,
              })
            ),
        },
      };

      const handlers = Route.options.server?.handlers as Record<
        "GET" | "POST",
        (context: { request: Request }) => Promise<Response>
      >;

      const testRuntime = ManagedRuntime.make(
        Layer.succeed(Identity, local).pipe(
          Layer.provideMerge(
            ConfigProvider.layer(
              ConfigProvider.fromEnvRecord({ MAX_BYTES: "1" })
            )
          )
        )
      );

      const run = spyOn(runtime, "runPromise").mockImplementation(
        testRuntime.runPromise as typeof runtime.runPromise
      );

      try {
        for (const path of [
          "callback/google",
          "callback/apple",
          "reset-password/test",
          "sign-in/email",
          "sign-up/email",
          "sign-out",
        ]) {
          const url = `${origin}/api/auth/${path}`;
          const native = path.startsWith("sign-");

          const request = new Request(
            url,
            native
              ? {
                  method: "POST",
                  headers: { "x-pilot-native": "1" },
                }
              : { headers: { authorization: "Bearer ignored" } }
          );

          const handler = handlers[native ? "POST" : "GET"];

          const response = yield* Effect.promise(() => handler({ request }));

          expect(response.status).toBe(302);
          expect(response.headers.get("location")).toBe(url);
          expect(response.headers.get("set-auth-token")).toBe(
            native ? "native" : null
          );
        }

        for (const from of [
          "https://appleid.apple.com",
          "https://other.example",
        ]) {
          const request = new Request(`${origin}/api/auth/callback/apple`, {
            method: "POST",
            headers: { origin: from },
            body: new URLSearchParams({ state: "test" }),
          });

          const response = yield* Effect.promise(() =>
            handlers.POST({ request })
          );

          expect(response.status).toBe(
            from === "https://appleid.apple.com" ? 302 : 403
          );
        }

        const browser = new Request(`${origin}/api/auth/sign-in/email`, {
          method: "POST",
          headers: { origin },
        });

        const denied = yield* Effect.promise(() =>
          handlers.POST({ request: browser })
        );

        expect(denied.status).toBe(403);

        let cancelled = false;

        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array(65_536));
            controller.enqueue(new Uint8Array(2));
          },
          cancel() {
            cancelled = true;
          },
        });

        const request = new Request(browser.url, {
          method: "POST",
          headers: { "x-pilot-native": "1" },
          body,
        });

        const oversized = yield* Effect.promise(() =>
          handlers.POST({ request })
        );

        expect(oversized.status).toBe(413);
        expect(cancelled).toBe(true);
      } finally {
        run.mockRestore();
        yield* Effect.promise(() => testRuntime.dispose());
      }
    }).pipe(
      Effect.provide(IdentityLive),
      Effect.provide(SmtpTransportLive),
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord({
          APPLE_CLIENT_ID: "service",
          APPLE_CLIENT_SECRET: "secret",
          PUBLIC_URL: origin,
          AUTH_SECRET: crypto.randomUUID(),
          DATABASE_URL: "postgres://localhost/unused",
          SMTP_URL: "smtp://localhost:1025",
          MAIL_FROM: "sender@example.org",
        })
      )
    )
  );
});
