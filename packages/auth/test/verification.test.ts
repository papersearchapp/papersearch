import { expect, test } from "bun:test";
import type { Message } from "@papersearch/mail";
import { SmtpTransport } from "@papersearch/mail";
import { betterAuth } from "better-auth";
import { ConfigProvider, Effect, Tracer } from "effect";
import {
  completeReset,
  Identity,
  IdentityLive,
  loginUserEmailPassword,
  logout,
  registerUserEmailPassword,
  requestReset,
  verifyUserEmailCode,
} from "../src";

const origin = "https://library.example.org";

for (const enabled of [true, false]) {
  test(`email verification enabled = ${enabled}`, async () => {
    const spans: Tracer.Span[] = [];

    const tracer = Tracer.make({
      span(options) {
        const span = Tracer.nativeTracer.span(options);
        spans.push(span);
        return span;
      },
    });

    const messages: Message[] = [];
    const credentials = {
      email: "reader@example.org",
      password: crypto.randomUUID(),
    };
    const flow = Effect.gen(function* () {
      const registration = yield* registerUserEmailPassword({
        ...credentials,
        name: "Reader",
      });
      if (!enabled) {
        expect(registration.status).toBe("registered");
        expect(registration.headers.getSetCookie().length).toBeGreaterThan(0);
        expect(messages).toHaveLength(0);
        const identity = yield* Identity;
        const cookies = (responseHeaders: Headers) =>
          new Headers({
            cookie: responseHeaders
              .getSetCookie()
              .map((value) => value.split(";")[0])
              .join("; "),
          });
        const headers = cookies(registration.headers);
        const read = () =>
          Effect.tryPromise(() => identity.auth.api.getSession({ headers }));
        expect((yield* read())?.user.email).toBe(credentials.email);
        yield* requestReset("absent@example.org");
        expect(messages).toHaveLength(0);
        yield* requestReset(credentials.email);
        expect(messages).toHaveLength(1);
        const link =
          messages[0].html.match(/href="([^"]+reset-password[^"]+)"/u)?.[1] ??
          "";
        const resetUrl = new URL(link);
        expect(resetUrl.origin).toBe(origin);
        expect(resetUrl.searchParams.get("callbackURL")).toBe(
          `${origin}/auth/recovery`
        );
        const newPassword = crypto.randomUUID();
        yield* completeReset({
          token: resetUrl.pathname.split("/").at(-1) ?? "",
          newPassword,
        });
        expect(yield* read()).toBeNull();
        const login = yield* loginUserEmailPassword({
          ...credentials,
          password: newPassword,
        });
        const expired = yield* logout(cookies(login.headers));
        expect(
          expired.getSetCookie().some((cookie) => cookie.includes("Max-Age=0"))
        ).toBe(true);
        return;
      }

      expect(registration.status).toBe("email_verification_required");
      expect(registration.headers.getSetCookie()).toHaveLength(0);
      expect(messages).toHaveLength(1);
      const wrong = yield* Effect.flip(
        loginUserEmailPassword({
          ...credentials,
          password: crypto.randomUUID(),
        })
      );
      expect(wrong._tag).toBe("InvalidCredentials");
      expect(messages).toHaveLength(1);
      const pending = yield* Effect.flip(loginUserEmailPassword(credentials));
      expect(pending._tag).toBe("UserNotVerified");
      expect(messages).toHaveLength(2);

      for (const message of messages) {
        expect(message.to).toBe(credentials.email);
        expect(message.html).toContain("Verify email address");
        const link =
          message.html.match(/href="([^"]+verify\/success[^"]+)"/u)?.[1] ?? "";
        expect(message.text).toContain(link);
        const url = new URL(link);
        expect(url.origin).toBe(origin);
        expect(url.pathname).toBe("/auth/verify/success");
        const token = url.searchParams.get("token") ?? "";
        expect(token).toBeTruthy();
        if (message === messages[1]) {
          expect((yield* verifyUserEmailCode({ token })).status).toBe(
            "verified"
          );
        }
      }
      expect((yield* loginUserEmailPassword(credentials)).status).toBe(
        "authenticated"
      );
      expect(messages).toHaveLength(2);
    });

    await Effect.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        const auth = betterAuth({
          ...identity.auth.options,
          database: undefined,
          session: {
            ...identity.auth.options.session,
            cookieCache: { enabled: false },
          },
          rateLimit: { enabled: false },
        });
        yield* flow.pipe(
          Effect.provideService(Identity, {
            ...identity,
            auth: { ...identity.auth, api: auth.api },
          })
        );
      }).pipe(
        Effect.provide(IdentityLive),
        Effect.provideService(Tracer.Tracer, tracer),
        Effect.provideService(SmtpTransport, {
          send: (message) =>
            Effect.sync((): undefined => {
              messages.push(message);
            }),
        }),
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromEnvRecord({
            PUBLIC_URL: origin,
            AUTH_SECRET: crypto.randomUUID(),
            DATABASE_URL: "postgres://localhost/unused",
            SMTP_URL: "smtp://localhost",
            MAIL_FROM: "library@example.org",
            EMAIL_VERIFICATION: String(enabled),
          })
        )
      )
    );

    const attributes = (name: string, key: string) =>
      spans
        .filter((span) => span.name === name)
        .map((span) => span.attributes.get(key));

    expect(attributes("Auth/RegisterUserEmailPassword", "auth.result")).toEqual(
      [enabled ? "email_verification_required" : "registered"]
    );
    expect(attributes("Auth/LoginUserEmailPassword", "auth.result")).toContain(
      "authenticated"
    );
    expect(attributes("Identity.sendAccountEmail", "auth.purpose")).toContain(
      enabled ? "verification" : "recovery"
    );
    expect(spans.some((span) => span.name === "Password.hash")).toBe(true);
    expect(spans.some((span) => span.name === "Password.verify")).toBe(true);

    if (enabled) {
      expect(attributes("Auth/LoginUserEmailPassword", "error.type")).toEqual([
        "InvalidCredentials",
        "UserNotVerified",
        undefined,
      ]);
    }

    const recorded = JSON.stringify(spans.map((span) => [...span.attributes]));
    expect(recorded).not.toContain(credentials.email);
    expect(recorded).not.toContain(credentials.password);
  });
}
