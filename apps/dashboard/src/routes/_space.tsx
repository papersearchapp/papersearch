import {
  createFileRoute,
  Outlet,
  redirect,
  useMatch,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SettingsDialog } from "@/components/settings/dialog";
import { useSettings } from "@/components/settings/navigation";
import { Sidebar, WorkspaceLayout } from "@/components/workspace/sidebar";
import { Workspace } from "@/components/workspace/workspace-context";
import { getAccount, rememberSpace } from "@/lib/account";
import { authFeatures } from "@/lib/auth/features";
import { signOut } from "@/lib/auth/logout";
import { message, unwrap } from "@/lib/result";

export const Route = createFileRoute("/_space")({
  validateSearch: (
    search
  ): { settings?: unknown; detail?: unknown; id?: unknown } => search,
  beforeLoad: async ({ abortController }) => {
    const context = await getAccount({ signal: abortController.signal });

    if (!context.spaces.length) {
      throw redirect({ to: "/auth/create-space", replace: true });
    }

    return context;
  },
  loader: ({ abortController }) =>
    authFeatures({ signal: abortController.signal }),
  headers: () => ({ "Cache-Control": "private, no-store" }),
  component: SpaceLayout,
});

function SpaceLayout() {
  const { account, spaces, currentSpaceId } = Route.useRouteContext();
  const [selectedId, setSelectedId] = useState(currentSpaceId);
  const documentSpaceId = useMatch({
    from: "/_space/documents/$documentId",
    shouldThrow: false,
    select: (match) => match.loaderData?.spaceId,
  });
  const space =
    spaces.find(({ id }) => id === (documentSpaceId ?? selectedId)) ??
    spaces[0];

  const { mfa } = Route.useLoaderData();
  const settings = useSettings({
    showWorkspace: false,
    account: {
      name: account.name,
      email: account.email,
      mfaAccount: mfa ? account.id : undefined,
    },
  });
  const [chat, setChat] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (documentSpaceId) {
      setSelectedId(documentSpaceId);
    }
  }, [documentSpaceId]);

  useEffect(() => {
    rememberSpace(space.id);
  }, [space.id]);

  async function logout() {
    if (pending) {
      return;
    }

    setPending(true);
    setError("");

    try {
      unwrap(await signOut());
      window.location.replace("/auth/login");
    } catch (cause) {
      setError(message(cause));
      setPending(false);
    }
  }

  return (
    <WorkspaceLayout
      sidebar={
        <Sidebar
          account={account}
          onChat={() => setChat((value) => value + 1)}
          onLogout={logout}
          onSettings={() => settings.openSettings()}
          onSpaceChange={setSelectedId}
          space={space}
          spaces={spaces}
        />
      }
    >
      {error && (
        <p className="p-4" role="alert">
          {error}
        </p>
      )}
      <Workspace.Provider value={{ space, accountId: account.id }}>
        <Outlet key={`${space.id}/${chat}`} />
      </Workspace.Provider>
      <SettingsDialog navigation={settings} />
    </WorkspaceLayout>
  );
}
