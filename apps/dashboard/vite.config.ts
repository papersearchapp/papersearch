import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({
  envDir: "../..",
  plugins: [tanstackStart(), react()],
  environments: {
    ssr: { build: { rolldownOptions: { external: ["@papersearch/core"] } } },
  },
  ssr: { external: ["@papersearch/core"] },
  server: { fs: { deny: [".env", "**/.env*", "**/.git/**"] } },
});
