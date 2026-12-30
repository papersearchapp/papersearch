# @pilot/mail

Set the following variables on the dashboard. Use the public dashboard origin for verification links.

```dotenv
PUBLIC_URL=https://pilot.example.org
SMTP_URL=smtps://username:password@smtp.example.org:465
MAIL_FROM=pilot@example.org
EMAIL_VERIFICATION=true
```

URL-encode credentials. For STARTTLS use a URL such as `smtp://username:password@smtp.example.org:587?requireTLS=true`.

Leave both mail settings empty to disable delivery. Configuring them enables password resets. Verification at signup is opt-in and requires both settings.

The dashboard runtimes expose `SmtpTransportLive` through `Layer.provideMerge`. Callers supply both HTML and plain text. The sender defaults to `MAIL_FROM`. Optional fields include `from`, `replyTo`, `cc`, and `bcc`.

```ts
import { SmtpTransport } from "@pilot/mail";
import { Effect } from "effect";

const sendNotice = Effect.fn("Notice.send")(function* (to: string) {
  const smtp = yield* SmtpTransport;
  yield* smtp.send({
    to,
    subject: "Account ready",
    html: "<p>Your account is ready.</p>",
    text: "Your account is ready.",
  });
});
```
