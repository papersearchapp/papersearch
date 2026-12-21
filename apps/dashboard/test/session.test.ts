import { expect, test } from "bun:test";
import { Identity, IdentityLive, SessionLookupFailed } from "@papersearch/auth";
import { SmtpTransportLive } from "@papersearch/mail";
import { ConfigProvider, Effect } from "effect";
import { requireSession } from "../src/lib/runtime.server";

const user = {
  id: "person",
  email: "person@example.org",
  name: "Person",
  createdAt: new Date(),
  updatedAt: new Date(),
  emailVerified: false,
  twoFactorEnabled: false,
  image: null,
};

function checkSession(
  person: typeof user | null | SessionLookupFailed,
  required = true,
  mode: Parameters<typeof requireSession>[1] = "workspace"
) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const identity = yield* Identity;
      const headers = new Headers();
      return yield* requireSession(headers, mode).pipe(
        Effect.provideService(Identity, {
          ...identity,
          lookupSession: (received) => {
            expect(received).toBe(headers);
            return person instanceof SessionLookupFailed
              ? Effect.fail(person)
              : Effect.succeed(
                  person
                    ? {
                        user: person,
                        session: {
                          id: "session",
                          userId: person.id,
                          createdAt: new Date(),
                          updatedAt: new Date(),
                          expiresAt: new Date(Date.now() + 60_000),
                          token: "test",
                        },
                      }
                    : { user: null, session: null }
                );
          },
        })
      );
    }).pipe(
      Effect.provide(IdentityLive),
      Effect.provide(SmtpTransportLive),
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord({
          PUBLIC_URL: "https://library.example.org",
          AUTH_SECRET: crypto.randomUUID(),
          DATABASE_URL: "postgres://localhost/unused",
          REQUIRE_MFA: String(required),
          SMTP_URL: "smtp://localhost:1025",
          MAIL_FROM: "sender@example.org",
          EMAIL_VERIFICATION: String(required),
        })
      )
    )
  );
}

test("missing and unavailable sessions fail separately", async () => {
  await expect(checkSession(null, false)).rejects.toMatchObject({
    _tag: "InvalidCredentials",
  });
  await expect(checkSession(new SessionLookupFailed())).rejects.toMatchObject({
    _tag: "SessionLookupFailed",
  });
});

test("required email verification precedes MFA enrollment", async () => {
  await expect(checkSession(user)).rejects.toMatchObject({
    _tag: "UserNotVerified",
  });
  const verified = { ...user, emailVerified: true };
  await expect(checkSession(verified)).rejects.toMatchObject({
    _tag: "MfaRequired",
  });
  expect((await checkSession(verified, true, "verified")).user).toEqual(
    verified
  );

  const enrolled = { ...verified, twoFactorEnabled: true };
  expect((await checkSession(enrolled)).user).toEqual(enrolled);
});

test("optional verification and MFA allow a signed-in user", async () => {
  expect((await checkSession(user, false)).user).toEqual(user);
});
