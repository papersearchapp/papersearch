import { expect, test } from "bun:test";
import { Schema } from "effect";
import { documentRow, job, retryMode } from "../src";

test("internal deletion markers and unknown stages cannot enter the library", () => {
  const row = {
    id: crypto.randomUUID(),
    name: "Example",
    mime: "text/plain",
    status: "running",
    created: new Date().toISOString(),
    preview: false,
    reason: null,
    kind: null,
    dates: [],
    tags: [],
    issuer: null,
  };

  const valid = Schema.is(documentRow);
  expect(valid(row)).toBe(true);
  expect(valid({ ...row, stage: "reading" })).toBe(true);
  expect(valid({ ...row, stage: "finished" })).toBe(false);
  expect(valid({ ...row, status: "deleting" })).toBe(false);
});

test("jobs require UUIDs and non-negative integer revisions", () => {
  const id = crypto.randomUUID();
  expect(Schema.is(job)({ id, revision: 0 })).toBe(true);
  expect(Schema.is(job)({ id, revision: -1 })).toBe(false);
  expect(Schema.is(job)({ id, revision: 0.1 })).toBe(false);
  expect(Schema.is(job)({ id: "invalid", revision: 1 })).toBe(false);
  expect(Schema.is(retryMode)("metadata")).toBe(true);
  expect(Schema.is(retryMode)("delete")).toBe(false);
});
