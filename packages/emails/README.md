# @papersearch/emails

Run these commands from this package directory.

- `bun run dev` or `bun run preview` opens the React Email development server.
- `bun run export` writes static HTML to `out/`.
- `bun run build:preview` builds the preview app. Run `bun run start` to serve it.

Each default export in `src/emails/` includes sample `PreviewProps`. The shared layout uses React Email’s Tailwind component with the pixel preset.

Import `VerifyEmail` and `ResetPassword` as React components or use the asynchronous helpers to produce a subject, inline-styled HTML and plain text.

```ts
import { renderVerification } from "@papersearch/emails";

const message = await renderVerification({ url: verificationUrl });
```

Use `renderPasswordReset({ url })` for reset links. Pass a trusted absolute URL to each template.
