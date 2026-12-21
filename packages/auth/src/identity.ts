import { Database } from "@papersearch/db";
import type { EmailProps } from "@papersearch/emails";
import { renderPasswordReset, renderVerification } from "@papersearch/emails";
import { SmtpTransport } from "@papersearch/mail";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { bearer, twoFactor } from "better-auth/plugins";
import { Context, Effect, Layer, Redacted } from "effect";
import { MailRenderFailed, SessionLookupFailed } from "./error";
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
      const mail = yield* SmtpTransport;
      const sendAccountEmail = Effect.fn("Identity.sendAccountEmail")(
        function* (
          to: string,
          render: (props: EmailProps) => ReturnType<typeof renderVerification>,
          url: string
        ) {
          const message = yield* Effect.tryPromise({
            try: () => render({ url }),
            catch: () => new MailRenderFailed(),
          });
          yield* mail.send({ to, ...message });
        }
      );

      const factor = twoFactor({
        issuer: "papersearch",
        allowPasswordless: true,
      });
      // Better Auth only matches password sign-ins by default. Run its same
      // challenge (including session revocation) for OAuth and ID-token logins.
      const challenge = factor.hooks.after[0];
      const auth = betterAuth({
        database: drizzleAdapter(database.db, { provider: "pg" }),
        baseURL: env.origin,
        secret: Redacted.value(env.authSecret),
        trustedOrigins: [env.origin],
        socialProviders: {
          ...(env.google && {
            google: {
              clientId: env.google.clientId,
              clientSecret: Redacted.value(env.google.clientSecret),
            },
          }),
        },
        logger: { disabled: true },
        advanced: {
          useSecureCookies: env.origin.startsWith("https:"),
          defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
          ipAddress: { ipAddressHeaders: ["x-real-ip"] },
        },
        emailVerification: env.requireEmailVerification
          ? {
              sendOnSignUp: true,
              sendOnSignIn: true,
              sendVerificationEmail: ({ user, token }) => {
                const url = new URL("/auth/verify/success", env.origin);
                url.searchParams.set("token", token);
                return Effect.runPromise(
                  sendAccountEmail(user.email, renderVerification, url.href)
                );
              },
            }
          : undefined,
        emailAndPassword: {
          enabled: true,
          password,
          minPasswordLength: 12,
          maxPasswordLength: 128,
          requireEmailVerification: env.requireEmailVerification,
          autoSignIn: !env.requireEmailVerification,
          revokeSessionsOnPasswordReset: true,
          sendResetPassword: env.recovery
            ? ({ user, url }) =>
                Effect.runPromise(
                  sendAccountEmail(user.email, renderPasswordReset, url)
                )
            : undefined,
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
        plugins: [
          factor,
          {
            id: "papersearch-social-mfa",
            hooks: {
              after: [
                {
                  matcher: ({ path }) =>
                    path === "/callback/:id" || path === "/sign-in/social",
                  handler: challenge.handler,
                },
                {
                  matcher: ({ path, context }) =>
                    path === "/callback/:id" &&
                    typeof context.returned === "object" &&
                    context.returned !== null &&
                    "twoFactorRedirect" in context.returned &&
                    context.returned.twoFactorRedirect === true,
                  handler: createAuthMiddleware((ctx) => {
                    throw ctx.redirect("/auth/mfa/verify");
                  }),
                },
              ],
            },
          },
          bearer({ requireSignature: true }),
        ],
      });

      return {
        auth,
        mfa: env.mfa,
        requireEmailVerification: env.requireEmailVerification,
        recovery: env.recovery,
        createSpace: (person: string, name: string) =>
          insertSpace(person, name).pipe(
            Effect.provideService(Database, database)
          ),
        profile: (person: Person) =>
          profile(person).pipe(Effect.provideService(Database, database)),
        loginMethods: Effect.fn("Identity.loginMethods")(function* (
          headers: Headers
        ) {
          const accounts = yield* Effect.tryPromise({
            try: () => auth.api.listUserAccounts({ headers }),
            catch: () => new SessionLookupFailed(),
          });
          return {
            hasPassword: accounts.some(
              (account) => account.providerId === "credential"
            ),
            hasGoogle:
              Boolean(auth.options.socialProviders.google) &&
              accounts.some((account) => account.providerId === "google"),
          };
        }),
        session: Effect.fn("Identity.session")(function* (headers: Headers) {
          const result = yield* Effect.tryPromise({
            try: () => auth.api.getSession({ headers }),
            catch: () => new SessionLookupFailed(),
          });
          return {
            ...(result ?? { user: null, session: null }),
          };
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
