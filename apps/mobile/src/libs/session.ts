import { Effect, Result } from "effect";
import * as SecureStore from "expo-secure-store";
import { createContext } from "react";
import { Expired, SessionCleanupFailed } from "../error";
import { key, request } from "./api";
import { getMessages } from "./locale";

export const restoreSession = Effect.tryPromise(() =>
  SecureStore.getItemAsync(key)
);

export const authenticate = Effect.fn("Mobile.authenticate")(function* (
  email: string,
  password: string,
  signup: boolean
) {
  const result = yield* request(
    signup ? "auth/sign-up/email" : "auth/sign-in/email",
    "",
    {
      email: email.trim(),
      password,
      ...(signup ? { name: email.split("@")[0] } : {}),
    }
  );
  return result.token;
});

// Expired sessions only need local cleanup. An offline sign-out must also
// remove the saved token, even when the server cannot confirm revocation.
export const endSession = Effect.fn("Mobile.endSession")(function* (
  token?: string
) {
  const remote = token
    ? yield* Effect.result(
        request("auth/sign-out", token, {}).pipe(Effect.timeout("5 seconds"))
      )
    : undefined;

  yield* Effect.tryPromise({
    try: () => SecureStore.deleteItemAsync(key),
    catch: () =>
      new SessionCleanupFailed({
        message: getMessages().session_cleanup_failed({}),
      }),
  }).pipe(Effect.retry({ times: 1 }));

  if (
    remote &&
    Result.isFailure(remote) &&
    !(remote.failure instanceof Expired)
  ) {
    return yield* Effect.fail(
      new SessionCleanupFailed({
        message: getMessages().logout_unconfirmed({}),
      })
    );
  }
});

export const SignOutContext = createContext<() => void>(() => undefined);
