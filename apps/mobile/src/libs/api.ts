import { authFailure } from "@papersearch/contracts";
import { Config, ConfigProvider, Effect, Schema } from "effect";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  AuthenticationFailed,
  DocumentBusy,
  DuplicateDocument,
  Expired,
  InsecureEndpoint,
  RequestFailed,
  UploadFailed,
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
        ? "http://10.0.2.2:43172"
        : "http://127.0.0.1:43172"
    ),
    Effect.provideService(ConfigProvider.ConfigProvider, publicEnvironment)
  )
);

const serverKey = "papersearch.server";
const savedServer = Effect.try(() => SecureStore.getItem(serverKey)).pipe(
  // Fall back to the configured host if device storage is locked.
  Effect.orElseSucceed(() => null)
);
export let endpoint = Effect.runSync(savedServer) ?? defaultEndpoint;

function sessionKey(origin: string) {
  if (origin === defaultEndpoint) {
    return `papersearch.session.${origin.replace(/[^a-zA-Z0-9._-]/gu, "_")}`;
  }
  return (
    "papersearch.custom." +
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
  body?: FormData | Record<string, string>
) {
  yield* checkEndpoint;
  const tokenKey = key;
  const form = body instanceof FormData;
  const response = yield* Effect.tryPromise((signal) =>
    fetch(`${endpoint}/api/${path}`, {
      method: body ? "POST" : "GET",
      signal,
      credentials: "omit",
      headers: {
        "X-Papersearch-Native": "1",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : JSON.stringify(body),
    })
  );

  if (response.status === 401 && token) {
    return yield* Effect.fail(new Expired());
  }

  const readBody = Effect.tryPromise(() => response.json()).pipe(
    Effect.orElseSucceed(() => null)
  );

  if (!response.ok && path.startsWith("auth/")) {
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

  if (response.status === 409) {
    if (
      Schema.is(Schema.Struct({ error: Schema.Literal("busy") }))(
        yield* readBody
      )
    ) {
      return yield* Effect.fail(
        new DocumentBusy({
          message: getMessages().processing_busy({}),
        })
      );
    }
    return yield* Effect.fail(
      new DuplicateDocument({
        message: getMessages().already_uploaded({}),
      })
    );
  }

  if (!response.ok) {
    return yield* Effect.fail(
      new RequestFailed({
        message: getMessages().account_error({}),
      })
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

  return { token: newToken, data: (yield* readBody) as unknown };
});

export const uploadDocument = Effect.fn("Mobile.upload")(function* (
  path: string,
  token: string,
  form: FormData,
  report: (fraction: number) => void
) {
  yield* checkEndpoint;
  yield* Effect.callback<void, Expired | DuplicateDocument | UploadFailed>(
    (resume) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${endpoint}/api/${path}`);
      xhr.withCredentials = false;
      xhr.setRequestHeader("X-Papersearch-Native", "1");
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      const fail = () =>
        resume(
          Effect.fail(
            new UploadFailed({
              message: getMessages().upload_failed({}),
            })
          )
        );
      xhr.onerror = fail;
      xhr.onabort = fail;
      xhr.ontimeout = fail;
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) {
          report(e.loaded / e.total);
        }
      };
      xhr.onload = () => {
        if (xhr.status === 401) {
          resume(Effect.fail(new Expired()));
        } else if (xhr.status === 409) {
          resume(
            Effect.fail(
              new DuplicateDocument({
                message: getMessages().already_uploaded({}),
              })
            )
          );
        } else if (xhr.status >= 200 && xhr.status < 300) {
          resume(Effect.void);
        } else {
          fail();
        }
      };
      xhr.send(form);
      return Effect.sync(() => xhr.abort());
    }
  );
});
