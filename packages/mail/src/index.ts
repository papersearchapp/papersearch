import { Config, Context, Effect, Layer, Redacted } from "effect";
import { createTransport } from "nodemailer";
import { InvalidMailSettings, MailDeliveryFailed } from "./error";

export * from "./error";

export const mailSettings = Effect.gen(function* () {
  const smtp = yield* Config.Redacted("SMTP_URL").pipe(
    Config.withDefault(Redacted.make(""))
  );
  const from = yield* Config.String("MAIL_FROM").pipe(Config.withDefault(""));
  const address = Redacted.value(smtp);
  if (!(address || from)) {
    return;
  }
  const url = URL.parse(address);
  if (!(url?.hostname && ["smtp:", "smtps:"].includes(url.protocol))) {
    return yield* new InvalidMailSettings({ message: "Invalid SMTP_URL" });
  }
  if (!/^[^\s@,;<>]+@[^\s@.,;<>]+(?:\.[^\s@.,;<>]+)+$/u.test(from)) {
    return yield* new InvalidMailSettings({ message: "Invalid MAIL_FROM" });
  }
  return { smtp, from };
});

type Addresses = string | string[];

export interface Message {
  bcc?: Addresses;
  cc?: Addresses;
  from?: string;
  html: string;
  replyTo?: Addresses;
  subject: string;
  text: string;
  to: Addresses;
}

export class SmtpTransport extends Context.Service<SmtpTransport>()(
  "papersearch/SmtpTransport",
  {
    make: Effect.gen(function* () {
      const settings = yield* mailSettings;
      const client = settings
        ? yield* Effect.acquireRelease(
            Effect.try({
              try: () => createTransport(Redacted.value(settings.smtp)),
              catch: () =>
                new InvalidMailSettings({ message: "Invalid SMTP_URL" }),
            }),
            (transport) => Effect.sync(() => transport.close())
          )
        : undefined;
      const send = Effect.fn("SmtpTransport.send")(function* ({
        from,
        to,
        cc,
        bcc,
        replyTo,
        subject,
        text,
        html,
      }: Message) {
        if (!(client && settings)) {
          return yield* new InvalidMailSettings({
            message: "SMTP is disabled",
          });
        }
        yield* Effect.tryPromise({
          try: () =>
            client.sendMail({
              from: from ?? settings.from,
              to,
              cc,
              bcc,
              replyTo,
              subject,
              text,
              html,
            }),
          catch: () => new MailDeliveryFailed(),
        });
      });
      return { send };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}
export const SmtpTransportLive = SmtpTransport.layer;
