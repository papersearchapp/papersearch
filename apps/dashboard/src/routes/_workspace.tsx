import { createFileRoute, redirect } from "@tanstack/react-router";
import { Monitor } from "lucide-react";
import { Brand, Login } from "../components/auth";
import { Preferences } from "../components/preferences";
import { Workspace } from "../components/workspace";
import { getSession } from "../lib/auth/session";
import { m } from "../paraglide/messages";

export const Route = createFileRoute("/_workspace")({
  ssr: "data-only",
  pendingComponent: WorkspacePending,
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.fetchQuery({
      queryKey: ["session"],
      queryFn: ({ signal }) => getSession({ signal }),
      staleTime: 0,
    });
    const params = new URLSearchParams(location.searchStr);
    if (
      !session.profile &&
      params.get("mode") !== "signup" &&
      !(
        session.recovery &&
        (params.has("token") || params.get("mode") === "forgot")
      )
    ) {
      throw redirect({ to: "/auth/login", search: { failed: undefined } });
    }
    return session;
  },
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
  const { recovery, profile } = Route.useRouteContext();
  return (
    <>
      {!profile && (
        <div className="sticky left-0 z-5 hidden items-center gap-2 bg-[#ffe0cc] p-3 text-[#692d0b] max-[995px]:flex">
          <Monitor />
          {m["navigation.warning"]()}
        </div>
      )}
      {!profile && <Preferences login />}
      {profile ? (
        <Workspace key={profile.email} profile={profile} />
      ) : (
        <Login recovery={recovery} />
      )}
    </>
  );
}
