import { expect, test } from "bun:test";
import { resolveSettings } from "../src/components/settings/navigation";

const context = { showWorkspace: true };

test("settings stay closed until requested", () => {
  expect(resolveSettings({}, context).isOpen).toBe(false);
  expect(resolveSettings({ settings: "unknown" }, context).activePage?.id).toBe(
    "general"
  );
});

test("only the correct parent can open a detail link", () => {
  const search = { settings: "account", detail: "security", id: 123 };
  const result = resolveSettings(search, context);

  expect(result.activeSubpage?.id).toBe("security");
  expect(result.entity).toBe("123");
  expect(
    resolveSettings({ ...search, settings: "general" }, context).activeSubpage
  ).toBeUndefined();
});

test("restricted destinations never render while permissions resolve", () => {
  const search = { settings: "notifications" };
  const pending = resolveSettings(search, null);
  const limited = resolveSettings(search, { showWorkspace: false });

  expect(pending.visible).toHaveLength(0);
  expect(pending.activePage).toBeUndefined();
  expect(limited.visible.map((page) => page.id)).not.toContain("notifications");
  expect(limited.activePage?.id).toBe("general");
  expect(resolveSettings(search, context).activePage?.id).toBe("notifications");
});

test("the signed-in workspace excludes preview destinations even on direct links", () => {
  const workspace = {
    account: { name: "Alex", email: "alex@example.com" },
    showWorkspace: false,
  };

  const result = resolveSettings(
    { settings: "account", detail: "security" },
    workspace
  );

  expect(result.activePage?.id).toBe("account");
  expect(result.activeSubpage).toBeUndefined();
  expect(result.visible.map((page) => page.id)).toEqual(["general", "account"]);
});
