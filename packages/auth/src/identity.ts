import { Database } from "@papersearch/db";
import type { EmailProps } from "@papersearch/emails";
import { renderPasswordReset, renderVerification } from "@papersearch/emails";
import { SmtpTransport } from "@papersearch/mail";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getOAuthState, getSessionFromCtx } from "better-auth/api";
import { bearer, twoFactor } from "better-auth/plugins";
import { Context, Effect, Layer, Redacted } from "effect";
import { audit } from "./audit";
import { MailRenderFailed, SessionLookupFailed } from "./error";
import type { Person } from "./operations/profile";
import { insertSpace, profile } from "./operations/profile";
import { identityFailure, requiresEnrollment } from "./policy";
import { authSettings } from "./settings";
import { socialMfa } from "./social-mfa";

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
      const runCallback = Effect.runPromiseWith(yield* Effect.context<never>());
      const auth = betterAuth({
        database: drizzleAdapter(database.db, { provider: "pg" }),
        baseURL: env.origin,
        secret: Redacted.value(env.authSecret),
        trustedOrigins: [env.origin],
        account: {
          accountLinking: { enabled: false, allowUnlinkingAll: false },
        },
        databaseHooks: {
          session: {
            create: {
              before: async (session, ctx) => {
                if (ctx?.path !== "/callback/:id") {
                  return;
                }
                const state = await getOAuthState();
                if (state?.purpose !== "mfa") {
                  return;
                }
                const original = await getSessionFromCtx(ctx);
                if (
                  !original ||
                  state.originalSession !== original.session.id ||
                  session.userId !== original.user.id ||
                  state.expectedUser !== session.userId
                ) {
                  return false;
                }
              },
            },
          },
          user: {
            update: {
              before: async (change, ctx) => {
                // A failed revocation must stop the flag change. The plugin
                // creates a replacement only after this update succeeds.
                if (
                  ctx &&
                  typeof change.twoFactorEnabled === "boolean" &&
                  (ctx.path === "/two-factor/verify-totp" ||
                    ctx.path === "/two-factor/disable")
                ) {
                  const active = await getSessionFromCtx(ctx);
                  if (!active) {
                    throw new SessionLookupFailed();
                  }
                  await ctx.context.internalAdapter.deleteUserSessions(
                    active.user.id
                  );
                  await runCallback(audit("sessions_revoked"));
                }
              },
            },
          },
        },
        socialProviders: {
          ...(env.google && {
            google: {
              prompt: "select_account",
              clientId: env.google.clientId,
              clientSecret: Redacted.value(env.google.clientSecret),
            },
          }),
        },
        logger: { disabled: true },
        advanced: {
          useSecureCookies: env.origin.startsWith("https:"),
          defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
          ipAddress: {
            ipAddressHeaders: env.trustProxy
              ? ["x-real-ip"]
              : ["x-papersearch-client-ip"],
          },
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
                runCallback(
                  // Recovery requests must look identical for unknown addresses
                  // and delivery failures. Report delivery problems to operators.
                  sendAccountEmail(user.email, renderPasswordReset, url).pipe(
                    Effect.catch(() => audit("reset_delivery_failed"))
                  )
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
          socialMfa(factor),
          bearer({ requireSignature: true }),
        ],
      });

      const lookupSession = Effect.fn("Identity.lookupSession")(function* (
        headers: Headers
      ) {
        const result = yield* Effect.tryPromise({
          try: () => auth.api.getSession({ headers }),
          catch: () => new SessionLookupFailed(),
        });
        return {
          ...(result ?? { user: null, session: null }),
        };
      });
      return {
        auth,
        origin: env.origin,
        trustProxy: env.trustProxy,
        googleEnabled: Boolean(env.google),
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
        lookupSession,
        // Existing service consumers need a workspace-eligible person or null.
        session: Effect.fn("Identity.session")(function* (headers: Headers) {
          const { user } = yield* lookupSession(headers);
          if (
            !user ||
            identityFailure(user, env) ||
            requiresEnrollment(user, env.mfa)
          ) {
            return null;
          }
          return user;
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
