import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth, audit } from "../audit";
import { AuthenticationUnavailable, InvalidCredentials } from "../error";
import { Identity } from "../identity";

export const requestReset = Effect.fn("Auth/RequestReset")(function* (
  email: string
) {
  const { auth, origin, recovery } = yield* Identity;
  if (!recovery) {
    return yield* new AuthenticationUnavailable();
  }
  yield* Effect.tryPromise({
    try: () =>
      auth.api.requestPasswordReset({
        body: { email, redirectTo: new URL("/auth/recovery", origin).href },
      }),
    catch: () => new AuthenticationUnavailable(),
  });
}, annotateAuth);

export const completeReset = Effect.fn("Auth/CompleteReset")(function* (body: {
  token: string;
  newPassword: string;
}) {
  const { auth } = yield* Identity;
  yield* Effect.tryPromise({
    try: () => auth.api.resetPassword({ body }),
    catch: (error) =>
      error instanceof APIError && error.statusCode < 500
        ? new InvalidCredentials()
        : new AuthenticationUnavailable(),
  });
  yield* audit("password_reset");
}, annotateAuth);

export const logout = Effect.fn("Auth/Logout")(function* (headers: Headers) {
  const { auth } = yield* Identity;
  const result = yield* Effect.tryPromise({
    try: () => auth.api.signOut({ headers, returnHeaders: true }),
    catch: () => new AuthenticationUnavailable(),
  });
  return result.headers;
}, annotateAuth);
