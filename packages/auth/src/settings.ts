import { mailSettings } from "@pilot/mail";
import { Config, Effect, Redacted, Schema } from "effect";
import { InvalidConfiguration } from "./error";

const credentials = Effect.fn("Auth.credentials")(function* (
  name: "GOOGLE" | "APPLE"
) {
  const clientId = yield* Config.String(`${name}_CLIENT_ID`).pipe(
    Config.withDefault("")
  );

  const clientSecret = yield* Config.Redacted(`${name}_CLIENT_SECRET`).pipe(
    Config.withDefault(Redacted.make(""))
  );

  if (clientId.trim() && Redacted.value(clientSecret).trim()) {
    return { clientId: clientId.trim(), clientSecret };
  }
});

const socialProviders = Effect.gen(function* () {
  const google = yield* credentials("GOOGLE");
  const apple = yield* credentials("APPLE");

  const enabled = yield* Config.Boolean("SOCIAL_LOGIN").pipe(
    Config.withDefault(Boolean(google || apple))
  );

  if (enabled && !(google || apple)) {
    return yield* new InvalidConfiguration({
      message: "SOCIAL_LOGIN requires a Google or Apple client ID and secret",
    });
  }

  return {
    google: enabled ? google : undefined,
    apple: enabled ? apple : undefined,
  };
});

export const authSettings = Effect.gen(function* () {
  // Require email verifications
  const requireEmailVerification = yield* Config.Boolean(
    "EMAIL_VERIFICATION"
  ).pipe(Config.withDefault(false));

  // 2FA
  const mfa = yield* Config.Boolean("MFA").pipe(Config.withDefault(true));

  const requireMfa = yield* Config.Boolean("REQUIRE_MFA").pipe(
    Config.withDefault(false)
  );

  if (requireMfa && !mfa) {
    return yield* new InvalidConfiguration({
      message: "REQUIRE_MFA requires MFA to be enabled",
    });
  }

  //
  const origin = yield* Config.String("PUBLIC_URL");
  const url = URL.parse(origin);

  if (
    url?.origin !== origin ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  ) {
    return yield* Effect.fail(
      new InvalidConfiguration({ message: "Invalid PUBLIC_URL" })
    );
  }

  const mail = yield* mailSettings.pipe(
    Effect.catchTag("InvalidMailSettings", ({ message }) =>
      Effect.fail(new InvalidConfiguration({ message }))
    )
  );
  if (requireEmailVerification && !mail) {
    return yield* new InvalidConfiguration({
      message: "EMAIL_VERIFICATION requires SMTP_URL and MAIL_FROM",
    });
  }

  return {
    mfa: mfa
      ? requireMfa
        ? ("required" as const)
        : ("optional" as const)
      : ("disabled" as const),
    trustProxy: yield* Config.Boolean("AUTH_TRUST_PROXY").pipe(
      Config.withDefault(false)
    ),
    ...(yield* socialProviders),
    requireEmailVerification,
    origin,
    recovery: Boolean(mail),
    authSecret: yield* Config.schema(
      Schema.Redacted(Schema.String.check(Schema.isMinLength(32))),
      "AUTH_SECRET"
    ),
  };
});
