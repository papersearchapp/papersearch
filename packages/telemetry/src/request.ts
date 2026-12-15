import { AsyncLocalStorage } from "node:async_hooks";
import type { Tracer } from "effect";
import { Effect } from "effect";
import { safeAttributes } from "./privacy";

// Hono handlers and Start server functions re-enter Effect through separate
// runtime calls. Keep the parent local to the request, never read client IDs.
const parent = new AsyncLocalStorage<Tracer.Span>();

export function withinRequest<A, E, R>(task: Effect.Effect<A, E, R>) {
  const span = parent.getStore();
  return span ? task.pipe(Effect.withParentSpan(span)) : task;
}

export const httpRequest = (
  name: "Api.request" | "Dashboard.request",
  method: string,
  route: string,
  handle: () => Promise<Response>
) =>
  Effect.gen(function* () {
    const span = yield* Effect.currentSpan;
    const response = yield* Effect.tryPromise(() =>
      parent.run(span, handle)
    ).pipe(Effect.tapError(() => Effect.logError("Request failed")));
    const attributes = safeAttributes({
      "http.request.method": method,
      "http.route": route,
      "http.response.status_code": response.status,
    });
    yield* Effect.annotateCurrentSpan(attributes);
    const event =
      response.status >= 500
        ? Effect.logError("Request failed")
        : response.status >= 400
          ? Effect.logWarning("Request rejected")
          : Effect.logInfo("Request completed");
    yield* event.pipe(Effect.annotateLogs(attributes));
    return response;
  }).pipe(Effect.withSpan(name, { kind: "server", root: true }));
