import { Database, schema } from "@papersearch/db";
import { renderPasswordReset, renderVerification } from "@papersearch/emails";
import { SmtpTransport } from "@papersearch/mail";
import { withinRequest } from "@papersearch/telemetry";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getOAuthState, getSessionFromCtx } from "better-auth/api";
import { bearer, twoFactor } from "better-auth/plugins";
import { Context, Effect, Layer, Redacted } from "effect";
import { annotateAuth, audit } from "./audit";
import { MailRenderFailed, SessionLookupFailed } from "./error";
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
function passwordCallbacks(
  run: <A, E>(task: Effect.Effect<A, E>) => Promise<A>
) {
  return {
    hash: (value: string) => run(hashPassword(value)),
    verify: ({ hash, password: input }: { hash: string; password: string }) =>
      run(verifyPassword(input, hash)),
  };
}

export const password = passwordCallbacks(Effect.runPromise);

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
          purpose: "verification" | "recovery",
          url: string
        ) {
          yield* Effect.annotateCurrentSpan("auth.purpose", purpose);

          const render =
            purpose === "verification"
              ? renderVerification
              : renderPasswordReset;

          const message = yield* Effect.tryPromise({
            try: () => render({ url }),
            catch: () => new MailRenderFailed(),
          });

          yield* mail.send({ to, ...message });
        },
        annotateAuth
      );

      const factor = twoFactor({
        issuer: "papersearch",
        allowPasswordless: true,
      });

      const run = Effect.runPromiseWith(yield* Effect.context<never>());

      function runCallback<A, E>(task: Effect.Effect<A, E>) {
        return run(withinRequest(task));
      }

      const auth = betterAuth({
        database: drizzleAdapter(database.db, { provider: "pg", schema }),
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
                return runCallback(
                  sendAccountEmail(user.email, "verification", url.href)
                );
              },
            }
          : undefined,
        emailAndPassword: {
          enabled: true,
          password: passwordCallbacks(runCallback),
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
                  sendAccountEmail(user.email, "recovery", url).pipe(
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

        yield* Effect.annotateCurrentSpan(
          "auth.session",
          result ? "present" : "absent"
        );

        return {
          ...(result ?? { user: null, session: null }),
        };
      }, annotateAuth);

      return {
        auth,
        origin: env.origin,
        trustProxy: env.trustProxy,
        googleEnabled: Boolean(env.google),
        mfa: env.mfa,
        requireEmailVerification: env.requireEmailVerification,
        recovery: env.recovery,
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
        }, annotateAuth),
        lookupSession,
        // Existing service consumers need a workspace-eligible person or null.
        session: Effect.fn("Identity.session")(function* (headers: Headers) {
          const { user } = yield* lookupSession(headers);
          if (
            !user ||
            identityFailure(user, env) ||
            requiresEnrollment(user, env.mfa)
          ) {
            yield* Effect.annotateCurrentSpan(
              "auth.session",
              user ? "restricted" : "absent"
            );

            return null;
          }
          yield* Effect.annotateCurrentSpan("auth.session", "eligible");

          return user;
        }, annotateAuth),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(Database.layer)
  );
}
export const IdentityLive = Identity.layer;
