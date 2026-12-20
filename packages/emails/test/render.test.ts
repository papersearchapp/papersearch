import { expect, test } from "bun:test";
import { renderPasswordReset, renderVerification } from "../src";

for (const [action, render] of [
  ["Verify email address", renderVerification],
  ["Reset password", renderPasswordReset],
] as const) {
  test(action, async () => {
    const url = "https://library.example.org/action?token=sample&next=home";
    const { html, text } = await render({ url });
    expect(html).toContain(action);
    expect(html).toContain(
      'href="https://library.example.org/action?token=sample&amp;next=home"'
    );
    expect(html).toContain("background-color:rgb(191,64,11)");
    expect(text).toContain(url);
  });
}
