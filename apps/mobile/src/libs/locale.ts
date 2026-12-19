import { getLocales, useLocales } from "expo-localization";
import * as de from "../paraglide/messages/de.js";
import * as en from "../paraglide/messages/en.js";

export function messagesFor(
  locales: readonly { languageCode: string | null }[]
) {
  for (const { languageCode } of locales) {
    if (languageCode === "de") {
      return de;
    }
    if (languageCode === "en") {
      return en;
    }
  }
  return en;
}

export function useMessages() {
  return messagesFor(useLocales());
}

export function getMessages() {
  return messagesFor(getLocales());
}
