import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Button, Select, SelectTrigger, SelectValue } from "../src";

test("the closed workspace selector renders the label before hydration", () => {
  const html = renderToStaticMarkup(
    <Select items={[{ value: "space-1", label: "Persönlich" }]} value="space-1">
      <SelectTrigger aria-label="Arbeitsbereich">
        <SelectValue />
      </SelectTrigger>
    </Select>
  );
  expect(html).toContain("Persönlich");
  expect(html).toContain('role="combobox"');
});

test("a download button renders a single link", () => {
  const html = renderToStaticMarkup(
    <Button
      nativeButton={false}
      render={
        <a download="file.pdf" href="/original">
          Download
        </a>
      }
    />
  );
  expect(html).toContain('download="file.pdf"');
  expect(html).toContain(">Download</a>");
  expect(html).not.toContain("<button");
});
