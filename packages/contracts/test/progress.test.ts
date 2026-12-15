import { expect, test } from "bun:test";
import { documentProgress } from "../src/index";

test("document milestones advance in processing order", () => {
  const stages = [
    documentProgress({ status: "uploading" }),
    documentProgress({ status: "queued" }),
    ...(["reading", "indexing", "classifying", "saving"] as const).map(
      (stage) => documentProgress({ status: "running", stage })
    ),
  ];
  expect(stages.map((step) => step?.completed)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(stages.every((step) => step?.total === 6)).toBe(true);
});

test("retries reset progress and older workers can omit the stage", () => {
  expect(
    documentProgress({ status: "queued", stage: "saving" })?.completed
  ).toBe(1);
  expect(documentProgress({ status: "running" })?.stage).toBe("reading");

  for (const status of ["ready", "partial", "failed"] as const) {
    expect(documentProgress({ status, stage: "saving" })).toBeNull();
  }
});
