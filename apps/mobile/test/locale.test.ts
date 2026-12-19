import { expect, mock, test } from "bun:test";
import de from "../messages/de.json";
import en from "../messages/en.json";

mock.module("expo-localization", () => ({
  useLocales: () => [],
  getLocales: () => [],
}));
const { messagesFor } = await import("../src/libs/locale");

test("uses the first supported language in device preference order", () => {
  const german = { languageCode: "de" };
  const english = { languageCode: "en" };
  expect<string>(
    messagesFor([{ languageCode: "fr" }, german, english]).documents({})
  ).toBe("Dokumente");
  expect<string>(messagesFor([english, german]).documents({})).toBe(
    "Documents"
  );
});

test("falls back to English without a supported language", () => {
  expect<string>(messagesFor([]).settings({})).toBe("Settings");
  expect<string>(
    messagesFor([{ languageCode: null }, { languageCode: "es" }]).settings({})
  ).toBe("Settings");
});

test("both catalogs define the same messages", () => {
  expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
});
