import { expect, test } from "bun:test";
import { createServer } from "node:net";
import { ConfigProvider, Effect } from "effect";
import { SmtpTransport, SmtpTransportLive } from "../src";

test("SMTP delivers supplied addresses and both message parts", async () => {
  let message = "";
  const server = createServer((socket) => {
    socket.write("220 localhost\r\n");
    let buffer = "";
    let data = false;
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n");
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data && line !== ".") {
          message += `${line}\r\n`;
          continue;
        }
        data = line === "DATA";
        socket.write(data ? "354 continue\r\n" : "250 OK\r\n");
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Missing port");
    }
    const url = "https://library.example/auth/verify/success?token=sample";
    await Effect.runPromise(
      Effect.gen(function* () {
        const mail = yield* SmtpTransport;
        yield* mail.send({
          to: ["reader@example.org"],
          replyTo: "support@example.org",
          cc: "copy@example.org",
          bcc: "hidden@example.org",
          subject: "Delivery test",
          html: `<a href="${url}">Open</a>`,
          text: `Open ${url}`,
        });
      }).pipe(
        Effect.provide(SmtpTransportLive),
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromEnvRecord({
            SMTP_URL: `smtp://127.0.0.1:${address.port}`,
            MAIL_FROM: "library@example.org",
          })
        )
      )
    );
    expect(message).toContain("From: library@example.org");
    expect(message).toContain("To: reader@example.org");
    expect(message).toContain("text/plain");
    expect(message).toContain("text/html");
    const decoded = message.replaceAll("=\r\n", "").replaceAll("=3D", "=");
    expect(decoded).toContain(`href="${url}"`);
    expect(decoded).toContain(`Open ${url}`);
    expect(message).toContain("Reply-To: support@example.org");
    expect(message).toContain("Cc: copy@example.org");
    expect(message).not.toContain("hidden@example.org");
  } finally {
    server.close();
  }
});
