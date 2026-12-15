import { Database } from "@papersearch/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import { Context, Effect, Layer, Redacted } from "effect";
import { createTransport } from "nodemailer";
import { SessionLookupFailed } from "./error";
import type { Person } from "./operations/profile";
import { insertSpace, profile } from "./operations/profile";
import { authSettings } from "./settings";

export const publicOrigin = authSettings.pipe(
  Effect.map(({ origin }) => origin)
);

const hashPassword = Effect.fn("Password.hash")((value: string) =>
  Effect.tryPromise(() =>
    Bun.password.hash(value, {
      algorithm: "argon2id",
      memoryCost: 65_536,
      timeCost: 3,
    })
  )
);

const verifyPassword = Effect.fn("Password.verify")(
  (input: string, hash: string) =>
    Effect.tryPromise(() => Bun.password.verify(input, hash))
);

// Better Auth expects Promise callbacks at this boundary.
export const password = {
  hash: (value: string) => Effect.runPromise(hashPassword(value)),
  verify: ({ hash, password: input }: { hash: string; password: string }) =>
    Effect.runPromise(verifyPassword(input, hash)),
};

export class Identity extends Context.Service<Identity>()(
  "papersearch/Identity",
  {
    make: Effect.gen(function* () {
      const database = yield* Database;
      const env = yield* authSettings;
      const mail = env.recovery
        ? yield* Effect.acquireRelease(
            Effect.sync(() => createTransport(Redacted.value(env.smtp))),
            (client) => Effect.sync(() => client.close())
          )
        : undefined;
      const sendResetPassword = mail
        ? ({ user, url }: { user: { email: string }; url: string }) =>
            Effect.runPromise(
              Effect.tryPromise(() =>
                mail.sendMail({
                  from: env.from,
                  to: user.email,
                  subject: "papersearch · Reset password",
                  text: `Reset password\n\n${url}\n\nIgnore this message if you did not request it.`,
                })
              ).pipe(Effect.asVoid)
            )
        : undefined;

      const auth = betterAuth({
        database: drizzleAdapter(database.db, { provider: "pg" }),
        baseURL: env.origin,
        secret: Redacted.value(env.authSecret),
        trustedOrigins: [env.origin],
        plugins: [bearer({ requireSignature: true })],
        logger: { disabled: true },
        advanced: {
          useSecureCookies: env.origin.startsWith("https:"),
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

      return {
        auth,
        recovery: env.recovery,
        createSpace: (person: string, name: string) =>
          insertSpace(person, name).pipe(
            Effect.provideService(Database, database)
          ),
        profile: (person: Person) =>
          profile(person).pipe(Effect.provideService(Database, database)),
        session: Effect.fn("Identity.session")(function* (headers: Headers) {
          const result = yield* Effect.tryPromise({
            try: () => auth.api.getSession({ headers }),
            catch: () => new SessionLookupFailed(),
          });
          return result?.user ?? null;
        }),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(Database.layer)
  );
}
export const IdentityLive = Identity.layer;
