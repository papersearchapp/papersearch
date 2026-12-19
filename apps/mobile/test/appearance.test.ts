import { expect, test } from "bun:test";
import { Effect } from "effect";
import { getItem, setItem } from "./secure-store";

const { readPreference, savePreference } = await import(
  "../src/libs/appearance"
);

test("a fresh install or an invalid preference follows the system", () => {
  expect(Effect.runSync(readPreference)).toBe("auto");
  getItem.mockReturnValueOnce("unknown");
  expect(Effect.runSync(readPreference)).toBe("auto");
});

test("a locked store does not block launch", () => {
  getItem.mockImplementationOnce(() => {
    throw new Error("locked");
  });
  expect(Effect.runSync(readPreference)).toBe("auto");
});

test("manual light, dark and returning to automatic survive a restart", () => {
  for (const mode of ["light", "dark", "auto"] as const) {
    Effect.runSync(savePreference(mode));
    const [key, saved] = setItem.mock.calls.at(-1) ?? [];
    expect(saved).toBe(mode);
    getItem.mockReturnValueOnce(saved ?? null);
    expect(Effect.runSync(readPreference)).toBe(mode);
    expect(getItem).toHaveBeenLastCalledWith(key);
  }
});
