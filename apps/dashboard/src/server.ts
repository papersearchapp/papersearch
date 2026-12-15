import { httpRequest } from "@papersearch/telemetry";
import type { Register } from "@tanstack/react-router";
import {
  createServerEntry,
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { useNitroHooks as nitroHooks } from "nitro/app";
import { runtime } from "./lib/runtime.server";

if (import.meta.hot) {
  import.meta.hot.dispose(() => runtime.dispose());
} else {
  nitroHooks().hook("close", () => runtime.dispose());
}

const handle = createStartHandler(defaultStreamHandler);

export default createServerEntry<Register>({
  fetch(request, options) {
    return runtime.runPromise(
      httpRequest(
        "Dashboard.request",
        request.method,
        new URL(request.url).pathname,
        async () => await handle(request, options)
      )
    );
  },
});
