import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  envDir: "../..",
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    react(),
    nitro({
      preset: "bun",
      routeRules: {
        "/**": {
          headers: {
            "Referrer-Policy": "no-referrer",
            "X-Frame-Options": "DENY",
            "X-Content-Type-Options": "nosniff",
          },
        },
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    allowedHosts: [
      "dashboard.papersearch.localhost",
      "dashboard.pilot.localhost",
    ],
    fs: { deny: [".env", "**/.env*", "**/.git/**"] },
  },
});
