import { expect, test } from "bun:test";
import { ConfigProvider, Effect } from "effect";
import { authSettings } from "../src/settings";

const settings = (values: Record<string, string>) =>
  Effect.provideService(
    authSettings,
    ConfigProvider.ConfigProvider,
    ConfigProvider.fromEnvRecord(values)
  );

test("web config rejects unsafe origins and incomplete mail settings", () => {
  const local = {
    PUBLIC_URL: "http://localhost:43170",
    AUTH_SECRET: "x".repeat(32),
  };
  expect(Effect.runSync(settings(local)).recovery).toBe(false);

  for (const origin of [
    "http://example.org",
    "https://example.org/path",
    "ftp://localhost",
  ]) {
    const exit = Effect.runSyncExit(settings({ ...local, PUBLIC_URL: origin }));
    expect(exit._tag).toBe("Failure");
  }

  const smtp = { ...local, SMTP_URL: "smtp://localhost:1025" };
  expect(Effect.runSyncExit(settings(smtp))._tag).toBe("Failure");
  const mail = settings({ ...smtp, MAIL_FROM: "user@example.org" });
  expect(Effect.runSync(mail).recovery).toBe(true);
});

test("verification requires a configured sender and SMTP relay", () => {
  const values = {
    PUBLIC_URL: "https://library.example.org",
    AUTH_SECRET: "x".repeat(32),
    EMAIL_VERIFICATION: "true",
  };
  expect(Effect.runSyncExit(settings(values))._tag).toBe("Failure");
  expect(
    Effect.runSync(
      settings({
        ...values,
        SMTP_URL: "smtps://relay.example.org:465",
        MAIL_FROM: "library@example.org",
      })
    ).requireEmailVerification
  ).toBe(true);
});

test("social login honors explicit configuration and preserves credentials-only deployments", () => {
  const base = {
    PUBLIC_URL: "https://example.org",
    AUTH_SECRET: "x".repeat(32),
  };
  const complete = {
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "secret",
  };
  const cases: Record<string, string>[] = [
    {},
    { GOOGLE_CLIENT_ID: "client" },
    { GOOGLE_CLIENT_SECRET: "secret" },
    complete,
  ];
  for (const credentials of cases) {
    expect(
      Effect.runSync(
        settings({ ...base, ...credentials, SOCIAL_LOGIN: "false" })
      ).google
    ).toBeUndefined();
    expect(
      Effect.runSyncExit(
        settings({ ...base, ...credentials, SOCIAL_LOGIN: "true" })
      )._tag
    ).toBe(credentials === complete ? "Success" : "Failure");
    expect(
      Boolean(Effect.runSync(settings({ ...base, ...credentials })).google)
    ).toBe(credentials === complete);
  }
});
