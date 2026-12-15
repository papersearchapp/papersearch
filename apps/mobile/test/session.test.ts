import { beforeEach, expect, mock, test } from "bun:test";
import { Effect } from "effect";
import { Expired, SessionCleanupFailed } from "../src/error";

const remove = mock(() => Promise.resolve());
const revoke = mock((): Effect.Effect<void, Error> => Effect.void);
mock.module("expo-secure-store", () => ({ deleteItemAsync: remove }));
mock.module("../src/libs/api", () => ({
  key: "session",
  request: revoke,
  t: (english: string) => english,
}));
const { endSession } = await import("../src/libs/session");

beforeEach(() => {
  remove.mockClear();
  revoke.mockClear();
});

test("expired sessions only remove local credentials and retry a transient failure", async () => {
  remove.mockRejectedValueOnce(new Error("locked"));
  await Effect.runPromise(endSession());
  expect(remove).toHaveBeenCalledTimes(2);
  expect(revoke).not.toHaveBeenCalled();
});

test("sign-out reports a persistent failure to delete the saved session", async () => {
  remove
    .mockRejectedValueOnce(new Error("locked"))
    .mockRejectedValueOnce(new Error("locked"));
  const error = await Effect.runPromise(endSession("token").pipe(Effect.flip));
  expect(error).toBeInstanceOf(SessionCleanupFailed);
  expect(error.message).toContain("remove");
  expect(remove).toHaveBeenCalledTimes(2);
});

test("offline sign-out removes credentials and reports the missing confirmation", async () => {
  revoke.mockReturnValueOnce(Effect.fail(new Error("offline")));
  const error = await Effect.runPromise(endSession("token").pipe(Effect.flip));
  expect(error.message).toContain("server");
  expect(remove).toHaveBeenCalledWith("session");
});

test("an already expired token needs no server confirmation", async () => {
  revoke.mockReturnValueOnce(Effect.fail(new Expired()));
  await Effect.runPromise(endSession("token"));
  expect(remove).toHaveBeenCalledWith("session");
});
