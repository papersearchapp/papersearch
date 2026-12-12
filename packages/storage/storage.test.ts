import { expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { cipher } from "./index";

test("objects are randomized and authenticated against tenant, path and contents", () => {
  const box = cipher(randomBytes(32)),
    msg = Buffer.from("paper");
  const bytes = box.seal("a/1", msg);
  expect(bytes).not.toEqual(box.seal("a/1", msg));
  expect(box.open("a/1", bytes)).toEqual(msg);
  expect(() => box.open("b/1", bytes)).toThrow();
  bytes[13] += 1;
  expect(() => box.open("a/1", bytes)).toThrow();
});
