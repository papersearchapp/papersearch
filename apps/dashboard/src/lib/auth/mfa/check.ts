import { Identity } from "@papersearch/auth";
import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runtime } from "../../runtime.server";

export const mfaSettings = createServerFn({ method: "GET" }).handler(
  async () => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    const { user, policy, verify, hasPassword } = await runtime.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        const person = yield* identity.session(request.headers);
        return {
          user: person,
          hasPassword: person
            ? yield* identity.hasPassword(request.headers)
            : false,
          policy: identity.mfa,
          verify: identity.requireEmailVerification,
        };
      }),
      { signal: request.signal }
    );
    if (!user) {
      throw redirect({ to: "/auth/login", search: { failed: undefined } });
    }
    if (verify && !user.emailVerified) {
      throw redirect({ to: "/auth/verify" });
    }
    return {
      enabled: Boolean(user.twoFactorEnabled),
      policy,
      email: user.email,
      hasPassword,
    };
  }
);
