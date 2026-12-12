import { authFailure } from "@papersearch/contracts";
import { getLocales } from "expo-localization";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
export const de = getLocales()[0]?.languageCode === "de";
export function t(en: string, german: string) {
  return de ? german : en;
}
export const endpoint =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android"
    ? "http://10.0.2.2:43171"
    : "http://127.0.0.1:43171");
export const key = `papersearch.session.${endpoint.replace(/[^a-zA-Z0-9._-]/gu, "_")}`;
export class Expired extends Error {}
export async function request(
  path: string,
  token: string,
  body?: FormData | Record<string, string>
) {
  checkEndpoint();
  const form = body instanceof FormData;
  const response = await fetch(`${endpoint}/api/${path}`, {
    method: body ? "POST" : "GET",
    credentials: "omit",
    headers: {
      "X-Papersearch-Native": "1",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (response.status === 401 && token) {
    throw new Expired();
  }
  if (!response.ok && path.startsWith("auth/")) {
    const reason = authFailure(
      path,
      response.status,
      await response.json().catch(() => null)
    );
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
    throw new Error(messages[reason]);
  }
  if (response.status === 409) {
    throw new Error(t("Already uploaded", "Bereits hochgeladen"));
  }
  if (!response.ok) {
    throw new Error(
      t(
        "Check your connection and account details.",
        "Prüfe deine Verbindung und Kontodaten."
      )
    );
  }
  const newToken = response.headers.get("set-auth-token");
  if (newToken && token !== newToken) {
    await SecureStore.setItemAsync(key, newToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }
  return { token: newToken, data: (await response.json()) as unknown };
}

function checkEndpoint() {
  if (
    !(
      endpoint.startsWith("https://") ||
      (__DEV__ &&
        /^http:\/\/(?:127\.0\.0\.1|10\.0\.2\.2|localhost):\d+$/u.test(endpoint))
    )
  ) {
    throw new Error("HTTPS required");
  }
}
export function uploadDocument(
  path: string,
  token: string,
  form: FormData,
  report: (fraction: number) => void
) {
  checkEndpoint();
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${endpoint}/api/${path}`);
    xhr.withCredentials = false;
    xhr.setRequestHeader("X-Papersearch-Native", "1");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    const fail = () =>
      reject(new Error(t("Upload failed", "Upload fehlgeschlagen")));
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
        reject(new Expired());
      } else if (xhr.status === 409) {
        reject(new Error(t("Already uploaded", "Bereits hochgeladen")));
      } else if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        fail();
      }
    };
    xhr.send(form);
  });
}
