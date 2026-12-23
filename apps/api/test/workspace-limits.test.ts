import { expect, test } from "bun:test";
import { ConfigProvider, Effect } from "effect";
import { workspaceLimit } from "../src/workspaces";

const limits = (values: Record<string, string>) =>
  Effect.all([
    workspaceLimit("MAX_USER_WORKSPACES"),
    workspaceLimit("MAX_USER_MEMBER_IN_WORKSPACE"),
  ]).pipe(
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromEnvRecord(values)
    )
  );

test("workspace limits are independent and optional", () => {
  expect(Effect.runSync(limits({}))).toEqual([0, 0]);

  expect(
    Effect.runSync(
      limits({ MAX_USER_WORKSPACES: "2", MAX_USER_MEMBER_IN_WORKSPACE: "" })
    )
  ).toEqual([2, 0]);

  expect(
    Effect.runSync(
      limits({ MAX_USER_WORKSPACES: "0", MAX_USER_MEMBER_IN_WORKSPACE: "5" })
    )
  ).toEqual([0, 5]);
});

test("invalid workspace limits fail closed", () => {
  for (const value of ["-1", "1.5", "invalid"]) {
    expect(
      Effect.runSyncExit(limits({ MAX_USER_WORKSPACES: value }))._tag
    ).toBe("Failure");
  }
});
