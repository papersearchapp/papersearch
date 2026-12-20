import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { SmtpTransportLive } from "@papersearch/mail";
import { ConfigProvider, Effect } from "effect";
import {
  disableUserMfa,
  Identity,
  IdentityLive,
  loginUserEmailPassword,
  regenerateUserMfaBackupCodes,
  registerUserEmailPassword,
  setupUserMfa,
  verifyUserMfaCode,
} from "../src";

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
      expect((yield* identity.session(headers))?.twoFactorEnabled).toBe(false);
      const verified = yield* verifyUserMfaCode({
        headers,
        code: authenticatorCode(setup.totpURI),
      });
      expect(
        (yield* identity.session(cookies(verified.headers)))?.twoFactorEnabled
      ).toBe(true);

      const challenge = yield* loginUserEmailPassword(credentials);
      expect(challenge.status).toBe("mfa_required");
      const backup = { method: "backup", code: setup.backupCodes[0] } as const;
      const recovered = yield* verifyUserMfaCode({
        ...backup,
        headers: cookies(challenge.headers),
      });
      expect((yield* identity.session(cookies(recovered.headers)))?.email).toBe(
        credentials.email
      );

      const next = yield* loginUserEmailPassword(credentials);
      const failure = yield* Effect.flip(
        verifyUserMfaCode({ ...backup, headers: cookies(next.headers) })
      );
      expect(failure._tag).toBe("InvalidMfaCode");

      const signedIn = yield* verifyUserMfaCode({
        headers: cookies(next.headers),
        code: authenticatorCode(setup.totpURI),
      });
      expect((yield* identity.session(cookies(signedIn.headers)))?.email).toBe(
        credentials.email
      );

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
          (yield* identity.session(cookies(disabled.headers)))?.twoFactorEnabled
        ).toBe(false);
        expect((yield* loginUserEmailPassword(credentials)).status).toBe(
          "authenticated"
        );
      }).pipe(
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromEnvRecord(settings)
        )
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
