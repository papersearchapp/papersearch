import { expect, test } from "bun:test";
import { credentials } from "@/lib/auth/credentials";

test("login trims the address and preserves password whitespace", () => {
  const password = " 0123456789 ";
  expect(credentials.parse({ email: " user@example.org ", password })).toEqual({
    email: "user@example.org",
    password,
  });
});

test("login reports malformed addresses and both password limits", () => {
  for (const password of ["x".repeat(11), "x".repeat(129)]) {
    const result = credentials.safeParse({ email: "user@", password });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      ["email"],
      ["password"],
    ]);
  }
});
