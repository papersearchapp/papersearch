import { expect, test } from "bun:test";
import { documentAsset } from "./paths";

test("document previews and downloads use the authenticated API from any dashboard route", () => {
  const page = "https://example.test/library/";
  for (const asset of ["thumbnail", "original"] as const) {
    const link = documentAsset("spaces/team/documents/file", asset);
    expect(new URL(link, page).href).toBe(
      `https://example.test/api/spaces/team/documents/file/${asset}`
    );
  }
});
