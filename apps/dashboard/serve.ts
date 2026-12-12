import { runtime } from "@papersearch/core";

const path = "./dist/server/server.js";
const entry: { default: { fetch: (request: Request) => Promise<Response> } } =
  await import(path);
const server = Bun.serve({
  hostname: process.env.BIND_HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 43_170),
  idleTimeout: 60,
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (pathname === "/health") {
      return new Response("ok");
    }
    if (pathname === "/icon.svg" || /^\/assets\/[\w.-]+$/u.test(pathname)) {
      const asset = Bun.file(`${import.meta.dir}/dist/client${pathname}`);
      if (await asset.exists()) {
        return new Response(asset);
      }
    }
    const response = await entry.default.fetch(req);
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  },
});
async function stop() {
  await server.stop();
  await runtime.dispose();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
