import { Effect, Schema } from "effect";
import * as SecureStore from "expo-secure-store";
import { createContext } from "react";

const key = "papersearch.appearance";
const preference = Schema.Literals(["auto", "dark", "light"]);
export type AppearancePreference = typeof preference.Type;

export const AppearanceContext = createContext<{
  preference: AppearancePreference;
  select: (next: AppearancePreference) => void;
} | null>(null);

export const readPreference = Effect.gen(function* () {
  const saved = yield* Effect.try(() => SecureStore.getItem(key));
  return yield* Schema.decodeUnknownEffect(preference)(saved ?? "auto");
}).pipe(
  // An unreadable preference should never prevent the app from opening.
  Effect.orElseSucceed(() => "auto" as const)
);

export const savePreference = Effect.fn("Mobile.saveAppearance")(function* (
  next: AppearancePreference
) {
  yield* Effect.try(() => SecureStore.setItem(key, next));
});
