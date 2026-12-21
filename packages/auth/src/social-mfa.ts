import type { BetterAuthPlugin } from "better-auth";
import { createAuthMiddleware, getOAuthState } from "better-auth/api";
import type { twoFactor } from "better-auth/plugins";

// 1.7.30 only challenges password paths. Reuse its session deletion and
// pending cookie handling. Reject upgrades with ambiguous hook semantics.
export function socialMfa(factor: ReturnType<typeof twoFactor>) {
  const [challenge, ...others] = factor.hooks.after;
  if (!challenge || others.length || typeof challenge.handler !== "function") {
    throw new Error("Unsupported Better Auth MFA hooks");
  }
  return {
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
          handler: createAuthMiddleware(async (ctx) => {
            const state = await getOAuthState();
            throw ctx.redirect(
              state?.purpose === "mfa"
                ? "/auth/mfa/verify?resume=true"
                : "/auth/mfa/verify"
            );
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
