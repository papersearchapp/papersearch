import { QueryClientProvider } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Monitor } from "lucide-react";
import { Brand, Login } from "../components/auth";
import { Preferences } from "../components/preferences";
import { Workspace } from "../components/workspace";
import { getSession } from "../lib/auth/session";
import { m } from "../paraglide/messages";

export const Route = createFileRoute("/_workspace")({
  ssr: "data-only",
  pendingComponent: WorkspacePending,
  beforeLoad: ({ context }) =>
    context.queryClient.fetchQuery({
      queryKey: ["session"],
      queryFn: ({ signal }) => getSession({ signal }),
      staleTime: 0,
    }),
  component: WorkspaceLayout,
});

function WorkspacePending() {
  return (
    <main
      aria-busy="true"
      className="grid min-h-dvh place-items-center motion-safe:animate-pulse"
    >
      <Brand />
    </main>
  );
}

function WorkspaceLayout() {
  const { recovery, profile, queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      {!profile && (
        <div className="sticky left-0 z-5 hidden items-center gap-2 bg-[#ffe0cc] p-3 text-[#692d0b] max-[995px]:flex">
          <Monitor />
          {m.warning()}
        </div>
      )}
      {!profile && <Preferences login />}
      {profile ? (
        <Workspace key={profile.email} profile={profile} />
      ) : (
        <Login recovery={recovery} />
      )}
    </QueryClientProvider>
  );
}
