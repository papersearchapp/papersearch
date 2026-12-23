import type { Home } from "@papersearch/contracts";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarProvider,
  SidebarTrigger,
} from "@papersearch/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { FolderPlus, LogOut, ShieldCheck, Users } from "lucide-react";
import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { signOut as endSession } from "../lib/auth/logout";
import { message, unwrap } from "../lib/result";
import { createWorkspace } from "../lib/workspaces/create";
import { joinWorkspace } from "../lib/workspaces/functions";
import { inviteMemberToWorkspace } from "../lib/workspaces/invite";
import { workspaceMembers } from "../lib/workspaces/queries";
import { Library } from "../library/layout";
import { m } from "../paraglide/messages";
import { Preferences } from "./preferences";
import { ResizableSidebar, readSidebarWidth } from "./resizable-sidebar";

export function Workspace({ profile }: { profile: Home }) {
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const opener = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const [active, select] = useState(localStorage.currentSpace);
  const [modal, show] = useState<"members" | "create" | "join" | null>(null);
  const [notice, notify] = useState("");
  const space =
    profile.spaces.find((s) => s.id === active) ?? profile.spaces[0];

  function change(key: string) {
    localStorage.currentSpace = key;
    select(key);
    show(null);
    notify("");
  }

  const report = (error: Error) => notify(message(error));

  const create = useMutation({
    mutationFn: (name: string) =>
      createWorkspace({ data: { name } }).then(unwrap),
    onSuccess: async ({ id }) => {
      await router.invalidate();
      change(id);
    },
    onError: report,
  });

  const join = useMutation({
    mutationFn: (code: string) =>
      joinWorkspace({ data: { code } }).then(unwrap),
    onSuccess: async () => {
      await router.invalidate();
      show(null);
      notify("");
    },
    onError: report,
  });

  const signOut = useMutation({
    mutationFn: () => endSession().then(unwrap),
    onSuccess: () => location.replace("/"),
    onError: report,
  });

  return (
    <SidebarProvider
      className="h-dvh"
      style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}
    >
      <Library
        key={space.id}
        spaceId={space.id}
        spaceName={
          space.name === "Personal" ? m["workspace.personal"]() : space.name
        }
      >
        {(navigation, upload) => (
          <ResizableSidebar setWidth={setSidebarWidth} width={sidebarWidth}>
            <SidebarContent>
              <SidebarHeader className="flex-row items-center justify-between p-0">
                <Select
                  items={profile.spaces.map((s) => ({
                    value: s.id,
                    label:
                      s.name === "Personal"
                        ? m["workspace.personal"]()
                        : s.name,
                  }))}
                  onValueChange={(value) => {
                    if (value !== null) {
                      change(value);
                    }
                  }}
                  value={space.id}
                >
                  <SelectTrigger
                    aria-label={m["workspace.workspace"]()}
                    className="space-picker"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {profile.spaces.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name === "Personal"
                          ? m["workspace.personal"]()
                          : s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SidebarTrigger
                  aria-label={m["navigation.toggleSidebar"]()}
                  className="sidebar-toggle"
                />
              </SidebarHeader>
              {navigation}
            </SidebarContent>
            <SidebarFooter className="gap-0 p-0">
              {upload}
              <details className="account">
                <summary className="flex cursor-pointer items-center gap-[10px] px-[5px] pt-[14px] font-medium">
                  <span className="bg-ink text-surface grid size-5 shrink-0 place-items-center rounded-full text-xs">
                    <span className="[text-box:trim-both_cap_alphabetic]">
                      {profile.email[0].toUpperCase()}
                    </span>
                  </span>
                  <span className="truncate">{profile.email}</span>
                </summary>
                <div className="flex flex-col gap-1 px-3 [&>button]:justify-start">
                  <Button
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      notify("");
                      show("create");
                    }}
                  >
                    <FolderPlus />
                    {m["workspace.create"]()}
                  </Button>
                  {space.admin && (
                    <Button
                      onClick={(event) => {
                        opener.current = event.currentTarget;
                        show("members");
                        notify("");
                      }}
                    >
                      <Users />
                      {m["workspace.members"]()}
                    </Button>
                  )}
                  <Button
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      notify("");
                      show("join");
                    }}
                  >
                    <Users />
                    {m["workspace.join"]()}
                  </Button>
                  {profile.invites.map((inv) => (
                    <Button
                      disabled={join.isPending}
                      key={inv.id}
                      onClick={() => join.mutate(inv.id)}
                      variant="outline"
                    >
                      {m["workspace.join"]()} · {inv.name}
                    </Button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <Preferences />
                  <Link
                    aria-label={m["mfa.title"]()}
                    title={m["mfa.title"]()}
                    to="/auth/mfa/setup"
                  >
                    <ShieldCheck size={18} />
                  </Link>
                  <Button
                    aria-label={m["auth.signout"]()}
                    disabled={signOut.isPending}
                    onClick={() => signOut.mutate()}
                    size="icon"
                  >
                    <LogOut />
                  </Button>
                </div>
                <small>
                  <ShieldCheck />
                  {m["processing.local"]()}
                </small>
              </details>
              {profile.invites.length > 0 && (
                <span className="text-sub">
                  {profile.invites.length} · {m["workspace.join"]()}
                </span>
              )}
              {notice && !modal && <p role="status">{notice}</p>}
            </SidebarFooter>
          </ResizableSidebar>
        )}
      </Library>
      {modal && (
        <Dialog
          onOpenChange={(open) => {
            if (!open) {
              show(null);
              notify("");
            }
          }}
          open
        >
          <DialogContent
            aria-describedby={undefined}
            closeLabel={m["common.close"]()}
            finalFocus={opener}
          >
            <DialogTitle className="pr-8">
              {m[`workspace.${modal}`]()}
            </DialogTitle>
            {modal === "members" ? (
              space.admin && <Members key={space.id} spaceId={space.id} />
            ) : (
              <WorkspaceForm
                action={modal}
                pending={create.isPending || join.isPending}
                submit={(value) => {
                  notify("");
                  if (modal === "create") {
                    create.mutate(value);
                  } else {
                    join.mutate(value);
                  }
                }}
              />
            )}
            {notice && <p role="status">{notice}</p>}
          </DialogContent>
        </Dialog>
      )}
    </SidebarProvider>
  );
}

function Members({ spaceId }: { spaceId: string }) {
  const people = useQuery(workspaceMembers(spaceId));
  const invite = useMutation({
    mutationFn: (email: string) =>
      inviteMemberToWorkspace({ data: { spaceId, email } }).then(unwrap),
  });

  return (
    <>
      {people.data?.map(({ email }) => (
        <p className="wrap-anywhere" key={email}>
          {email}
        </p>
      ))}
      {people.error && <p role="alert">{message(people.error)}</p>}
      <WorkspaceForm
        action="members"
        pending={invite.isPending}
        submit={(email, form) =>
          invite.mutate(email, { onSuccess: () => form.reset() })
        }
      />
      {invite.error && <p role="alert">{message(invite.error)}</p>}
      {invite.data && (
        <p role="status">
          {m["workspace.sent"]()} {invite.data.code}
        </p>
      )}
    </>
  );
}

function WorkspaceForm({
  action,
  pending,
  submit,
}: {
  action: "members" | "create" | "join";
  pending: boolean;
  submit: (value: string, form: HTMLFormElement) => void;
}) {
  const label = {
    join: m["workspace.code"],
    create: m["auth.name"],
    members: m["auth.email"],
  }[action]();
  return (
    <form
      className="my-0"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        submit(String(new FormData(form).get("value")), form);
      }}
    >
      <Input
        aria-label={label}
        name="value"
        placeholder={label}
        required
        type={action === "members" ? "email" : "text"}
      />
      <Button disabled={pending} type="submit" variant="default">
        {action === "members"
          ? m["workspace.send"]()
          : m[`workspace.${action}`]()}
      </Button>
    </form>
  );
}
