import { Config, Effect, Redacted, Schema } from "effect";
import { InvalidConfiguration } from "./error";

export const authSettings = Effect.gen(function* () {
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

  const smtp = yield* Config.Redacted("SMTP_URL").pipe(
    Config.withDefault(Redacted.make(""))
  );
  const address = Redacted.value(smtp);
  if (address && !(URL.canParse(address) && /^smtps?:/u.test(address))) {
    return yield* Effect.fail(
      new InvalidConfiguration({ message: "Invalid SMTP_URL" })
    );
  }

  const from = yield* Config.String("MAIL_FROM").pipe(Config.withDefault(""));

  if ((from || address) && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(from)) {
    return yield* Effect.fail(
      new InvalidConfiguration({ message: "Invalid MAIL_FROM" })
    );
  }

  return {
    origin,
    smtp,
    from,
    recovery: Boolean(address),
    authSecret: yield* Config.schema(
      Schema.Redacted(Schema.String.check(Schema.isMinLength(32))),
      "AUTH_SECRET"
    ),
  };
});
