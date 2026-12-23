import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Workspace } from "../components/workspace";
import { getProfile } from "../lib/workspaces/profile";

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
