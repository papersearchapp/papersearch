import { api, runtime } from "@papersearch/core";

const server = Bun.serve({
  hostname: process.env.BIND_HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 43_171),
  fetch: api.fetch,
  idleTimeout: 60,
  maxRequestBodySize: 101_000_000,
});
async function shutdown() {
  await server.stop();
  await runtime.dispose();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
