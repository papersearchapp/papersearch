import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { SmtpTransportLive } from "@papersearch/mail";
import { betterAuth } from "better-auth";
import { ConfigProvider, Effect } from "effect";
import {
  disableUserMfa,
  Identity,
  IdentityLive,
  isMfaSessionFresh,
  loginUserEmailPassword,
  regenerateUserMfaBackupCodes,
  registerUserEmailPassword,
  setupUserMfa,
  verifyUserMfaCode,
} from "../src";

test("MFA setup requires a session no older than ten minutes", () => {
  const now = Date.now();
  expect(isMfaSessionFresh(new Date(now - 599_000))).toBe(true);
  expect(isMfaSessionFresh(new Date(now - 600_001))).toBe(false);
});

const cookies = (headers: Headers) =>
  new Headers({
    cookie: headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });

// Act as an authenticator app using only the enrollment URI.
function authenticatorCode(uri: string) {
  const secret = new URL(uri).searchParams.get("secret") ?? "";
  const bits = Array.from(secret.replace(/[=]+$/u, ""), (character) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
      .indexOf(character)
      .toString(2)
      .padStart(5, "0")
  ).join("");
  const key = Buffer.from(
    (bits.match(/.{8}/gu) ?? []).map((byte) => Number.parseInt(byte, 2))
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  // biome-ignore lint/suspicious/noBitwiseOperators: RFC 4226 dynamic truncation
  const value = digest.readUInt32BE(digest[19] & 15) & 0x7f_ff_ff_ff;
  return String(value % 1_000_000).padStart(6, "0");
}

// Use a disposable migrated database. This creates a fresh account per run.
const url = process.env.MFA_TEST_DATABASE_URL;
test.skipIf(!url)(
  "MFA enrollment, recovery, code rotation and disabling",
  async () => {
    const credentials = {
      email: `${crypto.randomUUID()}@example.org`,
      password: crypto.randomUUID(),
    };
    const settings = {
      DATABASE_URL: url ?? "",
      PUBLIC_URL: "http://localhost:43170",
      AUTH_SECRET: crypto.randomUUID(),
    };
    const program = Effect.gen(function* () {
      const identity = yield* Identity;
      const registration = yield* registerUserEmailPassword({
        ...credentials,
        name: "Test",
      });
      expect(registration.status).toBe("mfa_setup_required");
      const headers = cookies(registration.headers);
      const setup = yield* setupUserMfa({
        headers,
        password: credentials.password,
      });
      expect((yield* identity.session(headers)).user?.twoFactorEnabled).toBe(
        false
      );
      const verified = yield* verifyUserMfaCode({
        headers,
        code: authenticatorCode(setup.totpURI),
      });
      expect(
        (yield* identity.session(cookies(verified.headers))).user
          ?.twoFactorEnabled
      ).toBe(true);

      const challenge = yield* loginUserEmailPassword(credentials);
      expect(challenge.status).toBe("mfa_required");
      const backup = { method: "backup", code: setup.backupCodes[0] } as const;
      const recovered = yield* verifyUserMfaCode({
        ...backup,
        headers: cookies(challenge.headers),
      });
      expect(
        (yield* identity.session(cookies(recovered.headers))).user?.email
      ).toBe(credentials.email);

      const next = yield* loginUserEmailPassword(credentials);
      const failure = yield* Effect.flip(
        verifyUserMfaCode({ ...backup, headers: cookies(next.headers) })
      );
      expect(failure._tag).toBe("InvalidMfaCode");

      const signedIn = yield* verifyUserMfaCode({
        headers: cookies(next.headers),
        code: authenticatorCode(setup.totpURI),
      });
      expect(
        (yield* identity.session(cookies(signedIn.headers))).user?.email
      ).toBe(credentials.email);

      const account = {
        headers: cookies(signedIn.headers),
        password: credentials.password,
      };
      const denied = yield* Effect.flip(disableUserMfa(account));
      expect(denied._tag).toBe("MfaRequired");

      const rotated = yield* regenerateUserMfaBackupCodes(account);
      const login = yield* loginUserEmailPassword(credentials);
      const challengeHeaders = cookies(login.headers);
      const expired = yield* Effect.flip(
        verifyUserMfaCode({
          method: "backup",
          headers: challengeHeaders,
          code: setup.backupCodes[1],
        })
      );
      expect(expired._tag).toBe("InvalidMfaCode");
      const replacement = yield* verifyUserMfaCode({
        method: "backup",
        headers: challengeHeaders,
        code: rotated.backupCodes[0],
      });

      const current = cookies(replacement.headers);
      yield* Effect.gen(function* () {
        const wrong = { headers: current, password: crypto.randomUUID() };
        expect((yield* Effect.flip(disableUserMfa(wrong)))._tag).toBe(
          "InvalidCredentials"
        );
        expect(
          (yield* Effect.flip(regenerateUserMfaBackupCodes(wrong)))._tag
        ).toBe("InvalidCredentials");
        const disabled = yield* disableUserMfa({
          headers: current,
          password: credentials.password,
        });
        expect(
          (yield* identity.session(cookies(disabled.headers))).user
            ?.twoFactorEnabled
        ).toBe(false);
        expect((yield* loginUserEmailPassword(credentials)).status).toBe(
          "authenticated"
        );
      }).pipe(
        Effect.provideService(Identity, { ...identity, mfa: "optional" })
      );
    });
    await Effect.runPromise(
      program.pipe(
        Effect.provide(IdentityLive),
        Effect.provide(SmtpTransportLive),
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromEnvRecord({ ...settings, REQUIRE_MFA: "true" })
        )
      )
    );
  }
);

test("Google-only accounts enroll without a password and must finish MFA on return", async () => {
  const origin = "http://localhost:43170";
  const options = await Effect.runPromise(
    Effect.map(Identity, (identity) => identity.auth.options).pipe(
      Effect.provide(IdentityLive),
      Effect.provide(SmtpTransportLive),
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord({
          DATABASE_URL: "postgres://localhost/unused",
          PUBLIC_URL: origin,
          AUTH_SECRET: crypto.randomUUID(),
          GOOGLE_CLIENT_ID: "client",
          GOOGLE_CLIENT_SECRET: "test-secret",
        })
      )
    )
  );
  const auth = betterAuth({
    ...options,
    database: undefined,
    rateLimit: { enabled: false },
  });
  const context = await auth.$context;
  const provider = context.socialProviders[0];
  if (!provider || typeof provider === "function") {
    throw new Error("Missing Google provider");
  }
  provider.validateAuthorizationCode = async () => ({ accessToken: "test" });
  const user = {
    email: "google@example.org",
    emailVerified: true,
    name: "Test",
  };
  provider.getUserInfo = async () => ({
    user,
    data: { ...user, sub: "google-user" },
  });
  async function google() {
    const start = await auth.api.signInSocial({
      body: { provider: "google", callbackURL: "/", disableRedirect: true },
      returnHeaders: true,
    });
    const state = new URL(start.response.url ?? "").searchParams.get("state");
    return auth.handler(
      new Request(
        `${origin}/api/auth/callback/google?code=test&state=${state}`,
        { headers: cookies(start.headers) }
      )
    );
  }
  const first = await google();
  expect(first.headers.get("location")).toBe("/");
  const headers = cookies(first.headers);
  expect((await auth.api.getSession({ headers }))?.user.email).toBe(user.email);
  const setup = await auth.api.enableTwoFactor({ headers, body: {} });
  if (setup.method !== "totp") {
    throw new Error("Expected TOTP");
  }
  await auth.api.verifyTOTP({
    headers,
    body: { code: authenticatorCode(setup.totpURI) },
  });
  const next = await google();
  expect(next.headers.get("location")).toBe("/auth/mfa/verify");
  expect(next.headers.has("set-auth-token")).toBe(false);
  const challenge = cookies(next.headers);
  expect(await auth.api.getSession({ headers: challenge })).toBeNull();
  const verified = await auth.api.verifyTOTP({
    headers: challenge,
    body: { code: authenticatorCode(setup.totpURI) },
    returnHeaders: true,
  });
  const current = cookies(verified.headers);
  expect((await auth.api.getSession({ headers: current }))?.user.email).toBe(
    user.email
  );
  expect(
    (await auth.api.generateBackupCodes({ headers: current, body: {} }))
      .backupCodes.length
  ).toBeGreaterThan(0);
  const disabled = await auth.api.disableTwoFactor({
    headers: current,
    body: {},
    returnHeaders: true,
  });
  expect(disabled.response.status).toBe(true);

  // A linked local credential restores the password requirement.
  const linked = cookies(disabled.headers);
  await auth.api.setPassword({
    headers: linked,
    body: { newPassword: crypto.randomUUID() },
  });
  await expect(
    auth.api.enableTwoFactor({ headers: linked, body: {} })
  ).rejects.toMatchObject({ body: { code: "INVALID_PASSWORD" } });
});
