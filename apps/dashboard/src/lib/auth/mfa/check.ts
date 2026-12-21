import { Identity, isMfaSessionFresh } from "@papersearch/auth";
import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runtime } from "../../runtime.server";

export const mfaSettings = createServerFn({ method: "GET" }).handler(
  async () => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    const {
      user: { user, session },
      hasGoogle,
      policy,
      verify,
      hasPassword,
    } = await runtime.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        const person = yield* identity.session(request.headers);
        return {
          user: person,
          ...(person.user
            ? yield* identity.loginMethods(request.headers)
            : { hasPassword: false, hasGoogle: false }),
          policy: identity.mfa,
          verify: identity.requireEmailVerification,
        };
      }),
      { signal: request.signal }
    );
    if (!(user && session)) {
      throw redirect({ to: "/auth/login", search: { failed: undefined } });
    }
    if (verify && !user.emailVerified) {
      throw redirect({ to: "/auth/verify" });
    }
    return {
      enabled: Boolean(user.twoFactorEnabled),
      policy,
      email: user.email,
      userId: user.id,
      fresh: isMfaSessionFresh(session.createdAt),
      hasGoogle,
      hasPassword,
    };
  }
);
