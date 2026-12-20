import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { Config, Effect } from "effect";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

const apiPort = Effect.runSync(
  Config.Port("DEV_API_PORT").pipe(Config.withDefault(43_172))
);

const apiProxy = { target: `http://127.0.0.1:${apiPort}`, changeOrigin: true };

export default defineConfig({
  envDir: "../..",
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    react(),
    nitro({
      preset: "bun",
      // Nitro handles extensionless requests before Vite's server.proxy.
      devProxy: {
        "/api/home": apiProxy,
        "/api/invites": apiProxy,
        "/api/spaces": apiProxy,
        "/api/spaces/**": apiProxy,
      },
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
    allowedHosts: ["dashboard.papersearch.localhost"],
    fs: { deny: [".env", "**/.env*", "**/.git/**"] },
  },
});
