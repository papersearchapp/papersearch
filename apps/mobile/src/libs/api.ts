import { Config, ConfigProvider, Effect, Schema } from "effect";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  AuthenticationFailed,
  Expired,
  InsecureEndpoint,
  RequestFailed,
} from "../error";
import { getMessages } from "./locale";

// Expo replaces this literal property at bundle time.
const publicEnvironment = ConfigProvider.fromEnvRecord({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

export const defaultEndpoint = Effect.runSync(
  Config.String("EXPO_PUBLIC_API_URL").pipe(
    Config.withDefault(
      Platform.OS === "android"
        ? "http://10.0.2.2:43170"
        : "http://127.0.0.1:43170"
    ),
    Effect.provideService(ConfigProvider.ConfigProvider, publicEnvironment)
  )
);

const serverKey = "pilot.server";
const savedServer = Effect.try(() => SecureStore.getItem(serverKey)).pipe(
  // Fall back to the configured host if device storage is locked.
  Effect.orElseSucceed(() => null)
);
export let endpoint = Effect.runSync(savedServer) ?? defaultEndpoint;

function sessionKey(origin: string) {
  if (origin === defaultEndpoint) {
    return `pilot.session.${origin.replace(/[^a-zA-Z0-9._-]/gu, "_")}`;
  }
  return (
    "pilot.custom." +
    Array.from(origin, (character) =>
      character.charCodeAt(0).toString(16)
    ).join("")
  );
}
export let key = sessionKey(endpoint);

export const probe = Effect.fn("Mobile.probe")(function* (address: string) {
  const url = yield* Effect.try(() => new URL(address.trim())).pipe(
    Effect.mapError(() => new InsecureEndpoint({ message: "Invalid URL" }))
  );
  const origin = url.origin;
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !allowed(origin)
  ) {
    return yield* Effect.fail(
      new InsecureEndpoint({ message: "HTTPS required" })
    );
  }
  const start = performance.now();
  const response = yield* Effect.tryPromise((signal) =>
    fetch(`${origin}/health`, {
      signal,
      credentials: "omit",
      cache: "no-store",
    })
  );
  if (
    !response.ok ||
    (yield* Effect.tryPromise(() => response.text())) !== "ok"
  ) {
    return yield* Effect.fail(
      new RequestFailed({ message: "Health check failed" })
    );
  }
  return { origin, latency: Math.round(performance.now() - start) };
}, Effect.timeout("6 seconds"));

export const connect = Effect.fn("Mobile.connect")(function* (address: string) {
  const { origin } = yield* probe(address);
  yield* Effect.try(() => SecureStore.setItem(serverKey, origin));
  endpoint = origin;
  key = sessionKey(origin);
});

function allowed(address: string) {
  return (
    address.startsWith("https://") ||
    (__DEV__ &&
      /^http:\/\/(?:127\.0\.0\.1|10\.0\.2\.2|localhost):\d+$/u.test(address))
  );
}

const checkEndpoint = Effect.gen(function* () {
  if (!allowed(endpoint)) {
    return yield* Effect.fail(
      new InsecureEndpoint({ message: "HTTPS required" })
    );
  }
});

export const request = Effect.fn("Mobile.request")(function* (
  path: string,
  token: string,
  body: Record<string, string>
) {
  yield* checkEndpoint;
  const tokenKey = key;
  const response = yield* Effect.tryPromise((signal) =>
    fetch(`${endpoint}/api/${path}`, {
      method: "POST",
      signal,
      credentials: "omit",
      headers: {
        "X-Pilot-Native": "1",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })
  );

  if (response.status === 401 && token) {
    return yield* Effect.fail(new Expired());
  }

  const readBody = Effect.tryPromise(() => response.json()).pipe(
    Effect.orElseSucceed(() => null)
  );

  if (!response.ok) {
    const reason = yield* authFailure(path, response.status, yield* readBody);
    const m = getMessages();
    const messages = {
      accountExists: m.account_exists({}),
      invalidLogin: m.invalid_login({}),
      tooManyAttempts: m.too_many_attempts({}),
      serviceUnavailable: m.service_unavailable({}),
      invalidEmail: m.invalid_email({}),
      passwordLength: m.password_length({}),
      failure: m.check_details({}),
    };
    return yield* Effect.fail(
      new AuthenticationFailed({ message: messages[reason] })
    );
  }

  const newToken = response.headers.get("set-auth-token");
  if (newToken && token !== newToken) {
    yield* Effect.tryPromise(() =>
      SecureStore.setItemAsync(tokenKey, newToken, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      })
    );
  }

  return { token: newToken };
});

export function authFailureReason(path: string, status: number, code: string) {
  if (status === 429) {
    return "tooManyAttempts";
  }

  if (status >= 500) {
    return "serviceUnavailable";
  }

  if (
    path === "auth/sign-up/email" &&
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "USER_ALREADY_EXISTS"].includes(
      code
    )
  ) {
    return "accountExists";
  }

  if (path === "auth/sign-in/email" && status === 401) {
    return "invalidLogin";
  }

  if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG") {
    return "passwordLength";
  }

  if (code === "INVALID_EMAIL") {
    return "invalidEmail";
  }

  return "failure";
}

const authFailure = Effect.fn("Auth.failure")(function* (
  path: string,
  status: number,
  body: unknown
) {
  const { code } = yield* Schema.decodeUnknownEffect(
    Schema.Struct({ code: Schema.String })
  )(body).pipe(Effect.orElseSucceed(() => ({ code: "" })));
  return authFailureReason(path, status, code);
});
