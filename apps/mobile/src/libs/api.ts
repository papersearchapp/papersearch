import { authFailure } from "@papersearch/contracts";
import { Config, ConfigProvider, Effect, Schema } from "effect";
import { getLocales } from "expo-localization";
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

export const de = getLocales()[0]?.languageCode === "de";

export function t(en: string, german: string) {
  return de ? german : en;
}
// Expo replaces this literal property at bundle time.
const publicEnvironment = ConfigProvider.fromEnvRecord({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

export const endpoint = Effect.runSync(
  Config.String("EXPO_PUBLIC_API_URL").pipe(
    Config.withDefault(
      Platform.OS === "android"
        ? "http://10.0.2.2:43172"
        : "http://127.0.0.1:43172"
    ),
    Effect.provideService(ConfigProvider.ConfigProvider, publicEnvironment)
  )
);

export const key = `papersearch.session.${endpoint.replace(/[^a-zA-Z0-9._-]/gu, "_")}`;

const checkEndpoint = Effect.gen(function* () {
  if (
    !(
      endpoint.startsWith("https://") ||
      (__DEV__ &&
        /^http:\/\/(?:127\.0\.0\.1|10\.0\.2\.2|localhost):\d+$/u.test(endpoint))
    )
  ) {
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
    const messages = {
      accountExists: t(
        "An account already exists for this email. Sign in with your password.",
        "Für diese E-Mail-Adresse gibt es schon ein Konto. Melde dich mit deinem Passwort an."
      ),
      invalidLogin: t(
        "Incorrect email or password.",
        "E-Mail-Adresse oder Passwort ist falsch."
      ),
      tooManyAttempts: t(
        "Too many attempts. Try again in a few minutes.",
        "Zu viele Versuche. Bitte warte ein paar Minuten."
      ),
      serviceUnavailable: t(
        "The server is unavailable. Try again later.",
        "Der Server ist gerade nicht erreichbar. Versuche es später erneut."
      ),
      invalidEmail: t(
        "Enter a valid email address.",
        "Gib eine gültige E-Mail-Adresse ein."
      ),
      passwordLength: t(
        "Use 12 to 128 characters.",
        "Verwende 12 bis 128 Zeichen."
      ),
      failure: t("Please check your details.", "Prüfe deine Angaben."),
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
          message: t(
            "This document is being processed.",
            "Das Dokument wird gerade verarbeitet."
          ),
        })
      );
    }
    return yield* Effect.fail(
      new DuplicateDocument({
        message: t("Already uploaded", "Bereits hochgeladen"),
      })
    );
  }

  if (!response.ok) {
    return yield* Effect.fail(
      new RequestFailed({
        message: t(
          "Check your connection and account details.",
          "Prüfe deine Verbindung und Kontodaten."
        ),
      })
    );
  }

  const newToken = response.headers.get("set-auth-token");
  if (newToken && token !== newToken) {
    yield* Effect.tryPromise(() =>
      SecureStore.setItemAsync(key, newToken, {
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
              message: t("Upload failed", "Upload fehlgeschlagen"),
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
                message: t("Already uploaded", "Bereits hochgeladen"),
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
