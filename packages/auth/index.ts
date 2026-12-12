import { web } from "@papersearch/config";
import { Database } from "@papersearch/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import { Context, Effect, Layer } from "effect";
import { createTransport } from "nodemailer";
export const password = {
  hash: (value: string) =>
    Bun.password.hash(value, {
      algorithm: "argon2id",
      memoryCost: 65_536,
      timeCost: 3,
    }),
  verify: ({ hash, password: input }: { hash: string; password: string }) =>
    Bun.password.verify(input, hash),
};
function create(db: Database["Service"]["db"]) {
  const env = web.parse(process.env);
  const mail = env.SMTP_URL ? createTransport(env.SMTP_URL) : undefined;
  const sendResetPassword = mail
    ? async ({ user, url }: { user: { email: string }; url: string }) => {
        await mail.sendMail({
          from: env.MAIL_FROM,
          to: user.email,
          subject: "papersearch · Reset password",
          text: `Reset password\n\n${url}\n\nIgnore this message if you did not request it.`,
        });
      }
    : undefined;
  const auth = betterAuth({
    database: drizzleAdapter(db, { provider: "pg" }),
    baseURL: env.PUBLIC_URL,
    secret: env.AUTH_SECRET,
    trustedOrigins: [env.PUBLIC_URL],
    plugins: [bearer({ requireSignature: true })],
    logger: { disabled: true },
    advanced: {
      useSecureCookies: env.PUBLIC_URL.startsWith("https:"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    },
    emailAndPassword: {
      enabled: true,
      password,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: false,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword,
    },
    session: { expiresIn: 604_800, updateAge: 86_400 },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 90,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 300, max: 5 },
        "/request-password-reset": { window: 300, max: 3 },
      },
    },
  });
  return { auth, close: () => mail?.close() };
}
export class Identity extends Context.Service<
  Identity,
  ReturnType<typeof create>
>()("Identity") {}
export const identity = Layer.effect(
  Identity,
  Effect.acquireRelease(
    Effect.map(Database, ({ db }) => create(db)),
    (v) => Effect.sync(v.close)
  )
);
