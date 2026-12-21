import { Identity } from "@papersearch/auth";
import { withinRequest } from "@papersearch/telemetry";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { Workspace } from "../components/workspace";
import { authMiddleware } from "../lib/middleware";
import { runtime } from "../lib/runtime.server";

const getProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context: { user } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const identity = yield* Identity;
        return yield* identity.profile(user);
      }).pipe(withinRequest),
      { signal: getRequest().signal }
    )
  );

export const Route = createFileRoute("/_workspace")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  pendingComponent: WorkspacePending,
  beforeLoad: async ({ abortController }) => ({
    profile: await getProfile({ signal: abortController.signal }),
  }),
  component: WorkspaceLayout,
});

function WorkspacePending() {
  return (
    <main
      aria-busy="true"
      className="grid min-h-dvh place-items-center motion-safe:animate-pulse"
    >
      <strong className="auth-brand flex items-center gap-2 text-xl">
        Papersearch
        <img
          alt=""
          className="size-[1cap] in-data-[theme=dark]:invert"
          src="/icon.svg"
        />
      </strong>
    </main>
  );
}

function WorkspaceLayout() {
  const { profile } = Route.useRouteContext();
  return (
    <ClientOnly fallback={<WorkspacePending />}>
      <Workspace key={profile.email} profile={profile} />
    </ClientOnly>
  );
}
