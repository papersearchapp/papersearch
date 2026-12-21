import { expect, spyOn, test } from "bun:test";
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
      const activeSession = Effect.fn("Test.activeSession")(function* (
        request: Headers
      ) {
        const active = yield* identity.lookupSession(request);

        if (!active.session) {
          throw new Error("Expected an active session");
        }

        return active;
      });

      const registration = yield* registerUserEmailPassword({
        ...credentials,
        name: "Test",
      });
      expect(registration.status).toBe("mfa_setup_required");
      const headers = cookies(registration.headers);
      const setup = yield* setupUserMfa({
        ...(yield* activeSession(headers)),
        headers,
        password: credentials.password,
      });
      expect(
        (yield* identity.lookupSession(headers)).user?.twoFactorEnabled
      ).toBe(false);
      const verified = yield* verifyUserMfaCode({
        active: yield* activeSession(headers),
        headers,
        code: authenticatorCode(setup.totpURI),
      });
      expect(
        (yield* identity.lookupSession(cookies(verified.headers))).user
          ?.twoFactorEnabled
      ).toBe(true);

      const challenge = yield* loginUserEmailPassword(credentials);
      expect(challenge.status).toBe("mfa_required");
      const backup = { method: "backup", code: setup.backupCodes[0] } as const;
      const recovered = yield* verifyUserMfaCode({
        active: { user: null, session: null },
        ...backup,
        headers: cookies(challenge.headers),
      });
      expect(
        (yield* identity.lookupSession(cookies(recovered.headers))).user?.email
      ).toBe(credentials.email);

      const next = yield* loginUserEmailPassword(credentials);
      const failure = yield* Effect.flip(
        verifyUserMfaCode({
          active: { user: null, session: null },
          ...backup,
          headers: cookies(next.headers),
        })
      );
      expect(failure._tag).toBe("InvalidMfaCode");

      const signedIn = yield* verifyUserMfaCode({
        active: { user: null, session: null },
        headers: cookies(next.headers),
        code: authenticatorCode(setup.totpURI),
      });
      expect(
        (yield* identity.lookupSession(cookies(signedIn.headers))).user?.email
      ).toBe(credentials.email);

      const account = {
        ...(yield* activeSession(cookies(signedIn.headers))),
        code: authenticatorCode(setup.totpURI),
        headers: cookies(signedIn.headers),
        password: credentials.password,
      };
      const denied = yield* Effect.flip(disableUserMfa(account));
      expect(denied._tag).toBe("MfaRequired");

      const missing = yield* Effect.flip(
        regenerateUserMfaBackupCodes({ ...account, code: undefined })
      );
      expect(missing._tag).toBe("ExistingFactorRequired");
      const stale = {
        ...account,
        session: { ...account.session, createdAt: new Date(0) },
      };

      expect(
        (yield* Effect.flip(regenerateUserMfaBackupCodes(stale)))._tag
      ).toBe("SessionAgeError");
      const rotated = yield* regenerateUserMfaBackupCodes(account);
      const login = yield* loginUserEmailPassword(credentials);
      const challengeHeaders = cookies(login.headers);
      const expired = yield* Effect.flip(
        verifyUserMfaCode({
          active: { user: null, session: null },
          method: "backup",
          headers: challengeHeaders,
          code: setup.backupCodes[1],
        })
      );
      expect(expired._tag).toBe("InvalidMfaCode");
      const replacement = yield* verifyUserMfaCode({
        active: { user: null, session: null },
        method: "backup",
        headers: challengeHeaders,
        code: rotated.backupCodes[0],
      });

      const current = cookies(replacement.headers);
      yield* Effect.gen(function* () {
        const wrong = {
          ...(yield* activeSession(current)),
          code: authenticatorCode(setup.totpURI),
          headers: current,
          password: crypto.randomUUID(),
        };
        expect((yield* Effect.flip(disableUserMfa(wrong)))._tag).toBe(
          "InvalidCredentials"
        );
        expect(
          (yield* Effect.flip(regenerateUserMfaBackupCodes(wrong)))._tag
        ).toBe("InvalidCredentials");
        const disabled = yield* disableUserMfa({
          ...(yield* activeSession(current)),
          headers: current,
          code: authenticatorCode(setup.totpURI),
          password: credentials.password,
        });
        expect(
          (yield* identity.lookupSession(cookies(disabled.headers))).user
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
    session: { ...options.session, cookieCache: { enabled: false } },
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
  async function google(
    additionalData?: Record<string, string>,
    original?: Headers
  ) {
    const start = await auth.api.signInSocial({
      body: {
        provider: "google",
        callbackURL: "/",
        disableRedirect: true,
        additionalData,
        errorCallbackURL: "/auth/login?failed=true",
      },
      returnHeaders: true,
    });
    const state = new URL(start.response.url ?? "").searchParams.get("state");
    const callbackHeaders = cookies(start.headers);
    if (original) {
      callbackHeaders.set(
        "cookie",
        [callbackHeaders.get("cookie"), original.get("cookie")].join("; ")
      );
    }
    return auth.handler(
      new Request(
        `${origin}/api/auth/callback/google?code=test&state=${state}`,
        { headers: callbackHeaders }
      )
    );
  }
  const passwordEmail = "local@example.org";
  await auth.api.signUpEmail({
    body: {
      email: passwordEmail,
      password: crypto.randomUUID(),
      name: "Local",
    },
  });
  user.email = passwordEmail;
  const collision = await google();
  expect(collision.headers.get("location")).not.toBe("/");
  expect(
    await auth.api.getSession({ headers: cookies(collision.headers) })
  ).toBeNull();
  user.email = "google@example.org";
  const first = await google();
  expect(first.headers.get("location")).toBe("/");
  const headers = cookies(first.headers);
  expect((await auth.api.getSession({ headers }))?.user.email).toBe(user.email);
  const active = await auth.api.getSession({ headers });
  if (!active) {
    throw new Error("Missing session");
  }
  const intent = {
    purpose: "mfa",
    expectedUser: active.user.id,
    originalSession: active.session.id,
  };
  const mismatch = await google({ ...intent, expectedUser: "wrong" }, headers);
  expect(
    await auth.api.getSession({ headers: cookies(mismatch.headers) })
  ).toBeNull();
  expect(mismatch.headers.get("location")).not.toBe("/");
  const concurrent = cookies((await google(intent, headers)).headers);
  expect((await auth.api.getSession({ headers: concurrent }))?.user.id).toBe(
    (await auth.api.getSession({ headers }))?.user.id
  );
  expect(await auth.api.getSession({ headers: concurrent })).toBeTruthy();
  const setup = await auth.api.enableTwoFactor({ headers, body: {} });
  if (setup.method !== "totp") {
    throw new Error("Expected TOTP");
  }
  await auth.api.verifyTOTP({
    headers,
    body: { code: authenticatorCode(setup.totpURI) },
  });
  expect(
    await auth.api.getSession({ headers: new Headers(concurrent) })
  ).toBeNull();
  expect(
    await auth.api.getSession({ headers: new Headers(headers) })
  ).toBeNull();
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
  const revoke = spyOn(
    context.internalAdapter,
    "deleteUserSessions"
  ).mockRejectedValueOnce(new Error("revocation unavailable"));
  try {
    await expect(
      auth.api.disableTwoFactor({ headers: current, body: {} })
    ).rejects.toThrow();
    expect(
      (await auth.api.getSession({ headers: current }))?.user.twoFactorEnabled
    ).toBe(true);
  } finally {
    revoke.mockRestore();
  }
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

test("freshness includes the boundary and rejects future timestamps", () => {
  const now = 1_000_000;
  expect(isMfaSessionFresh(new Date(now - 600_000), now)).toBe(true);
  expect(isMfaSessionFresh(new Date(now - 600_001), now)).toBe(false);
  expect(isMfaSessionFresh(new Date(now + 1), now)).toBe(false);
});
