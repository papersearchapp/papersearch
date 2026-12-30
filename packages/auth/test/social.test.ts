import { expect, spyOn, test } from "bun:test";
import { SmtpTransportLive } from "@pilot/mail";
import { betterAuth } from "better-auth";
import { ConfigProvider, Effect } from "effect";
import { Identity, IdentityLive, loginUserSocial } from "../src";

const origin = "https://pilot.example.org";

function startSocial(
  credentials: Record<string, string>,
  resumeMfa = false,
  provider: "google" | "apple" = "google"
) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const identity = yield* Identity;
      // Run the real OAuth API with in-memory state and no external services.
      const { api } = betterAuth({
        ...identity.auth.options,
        database: undefined,
        rateLimit: { enabled: false },
      });
      const signIn = spyOn(api, "signInSocial");

      const result = yield* loginUserSocial(
        provider,
        resumeMfa
          ? { user: { id: "person" }, session: { id: "session" } }
          : undefined
      ).pipe(
        Effect.provideService(Identity, {
          ...identity,
          auth: { ...identity.auth, api },
        })
      );
      expect(signIn.mock.calls[0]?.[0]?.body.callbackURL).toBe(
        resumeMfa ? "/auth/mfa/setup?account=person" : "/"
      );
      return result;
    }).pipe(
      Effect.provide(IdentityLive),
      Effect.provide(SmtpTransportLive),
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord({
          PUBLIC_URL: origin,
          AUTH_SECRET: crypto.randomUUID(),
          DATABASE_URL: "postgres://localhost/unused",
          ...credentials,
        })
      )
    )
  );
}

test("Google login requires both credentials", async () => {
  await expect(
    startSocial({ GOOGLE_CLIENT_ID: "client" })
  ).rejects.toMatchObject({
    _tag: "SocialLoginDisabled",
  });
});

test.each([origin, "http://127.0.0.1:43170"])(
  "Google login returns an authorization URL and state cookie for %s",
  async (publicUrl) => {
    const { headers, url } = await startSocial({
      PUBLIC_URL: publicUrl,
      GOOGLE_CLIENT_ID: "client",
      GOOGLE_CLIENT_SECRET: "test-secret",
    });
    expect(
      headers.getSetCookie().some((cookie) => cookie.includes("HttpOnly"))
    ).toBe(true);
    const target = new URL(url);
    expect(target.origin).toBe("https://accounts.google.com");
    expect(target.searchParams.get("client_id")).toBe("client");
    expect(target.searchParams.get("redirect_uri")).toBe(
      `${publicUrl}/api/auth/callback/google`
    );
    expect(target.searchParams.get("state")).toBeTruthy();
    expect(target.searchParams.get("code_challenge")).toBeTruthy();
    expect(url).not.toContain("test-secret");
  }
);

test("Google reauthentication resumes optional MFA setup for the original account", async () => {
  await startSocial(
    {
      GOOGLE_CLIENT_ID: "client",
      GOOGLE_CLIENT_SECRET: "test-secret",
      REQUIRE_MFA: "false",
    },
    true
  );
});

test("Apple alone supports sign-in and MFA with a form POST callback", async () => {
  for (const resume of [false, true]) {
    const { url } = await startSocial(
      {
        SOCIAL_LOGIN: "true",
        APPLE_CLIENT_ID: "service",
        APPLE_CLIENT_SECRET: "test-secret",
      },
      resume,
      "apple"
    );
    const target = new URL(url);

    expect(target.origin).toBe("https://appleid.apple.com");
    expect(target.searchParams.get("redirect_uri")).toBe(
      `${origin}/api/auth/callback/apple`
    );
    expect(target.searchParams.get("response_mode")).toBe("form_post");
    expect(url).not.toContain("test-secret");
  }
});
