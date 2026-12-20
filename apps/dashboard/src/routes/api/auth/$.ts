import { createFileRoute } from "@tanstack/react-router";
import { handleAuth } from "../../../lib/auth/handler.server";
import { runtime } from "../../../lib/runtime.server";

function handle({ request }: { request: Request }) {
  return runtime.runPromise(handleAuth(request), { signal: request.signal });
}

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handle, POST: handle } },
});
