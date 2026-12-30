import { expect, test } from "bun:test";
import { documentChanges, documentFields } from "../src/lib/documents/fields";

test("creation requires a nonblank title and a web URL", () => {
  const rawFileUrl = "https://example.org/file.pdf";

  expect(documentFields.parse({ title: " File ", rawFileUrl })).toEqual({
    title: "File",
    rawFileUrl,
  });

  expect(documentFields.safeParse({ title: " ", rawFileUrl }).success).toBe(
    false
  );
  expect(
    documentFields.safeParse({ title: "File", rawFileUrl: "invalid" }).success
  ).toBe(false);
});

test("edits preserve omitted fields and cannot move documents between spaces", () => {
  expect(documentChanges.parse({ title: "New", spaceId: "other" })).toEqual({
    title: "New",
  });
  expect(documentChanges.safeParse({ spaceId: "other" }).success).toBe(false);
  expect(documentChanges.parse({ text: "", tags: [] })).toEqual({
    text: "",
    tags: [],
  });
});
