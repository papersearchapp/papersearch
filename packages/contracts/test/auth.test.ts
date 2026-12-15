import { expect, test } from "bun:test";
import { Effect } from "effect";
import { authFailure as failure } from "../src/index";

const authFailure = (...args: Parameters<typeof failure>) =>
  Effect.runSync(failure(...args));

test("signup distinguishes duplicate accounts from other 422 responses", () => {
  const signup = "auth/sign-up/email";
  expect(
    authFailure(signup, 422, { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" })
  ).toBe("accountExists");
  expect(authFailure(signup, 422, { code: "FAILED_TO_CREATE_USER" })).toBe(
    "failure"
  );
  expect(authFailure(signup, 429, null)).toBe("tooManyAttempts");
  expect(authFailure("auth/sign-in/email", 401, null)).toBe("invalidLogin");
  expect(authFailure(signup, 503, null)).toBe("serviceUnavailable");
});
