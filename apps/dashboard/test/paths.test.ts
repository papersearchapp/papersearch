import { expect, test } from "bun:test";
import { documentAsset } from "../src/paths";

test("document previews and downloads use the authenticated API from any dashboard route", () => {
  const origin = "https://example.test";

  for (const route of ["/", "/deadlines", "/processing", "/chat"]) {
    const page = new URL(route, origin);
    for (const asset of ["thumbnail", "original"] as const) {
      const link = documentAsset("spaces/team/documents/file", asset);
      expect(new URL(link, page).href).toBe(
        `https://example.test/api/spaces/team/documents/file/${asset}`
      );
    }
  }
});
