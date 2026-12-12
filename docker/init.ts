import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

writeFileSync(
  ".env",
  (await Bun.file(".env.example").text()).replaceAll(
    "=generate",
    () => `=${randomBytes(32).toString("hex")}`
  ),
  { flag: "wx", mode: 0o600 }
);
