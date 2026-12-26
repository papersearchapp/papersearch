import type { Home } from "@papersearch/contracts";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
} from "@papersearch/ui";
import { Link } from "@tanstack/react-router";
import { FolderPlus, LogOut, ShieldCheck, Users } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "../../paraglide/messages";
import { Preferences } from "../preferences";
import { ResizableSidebar } from "../resizable-sidebar";

export function WorkspaceSidebar({
  profile,
  space,
  navigation,
  upload,
  sidebarWidth,
  setSidebarWidth,
  notice,
  joining,
  signingOut,
  onChange,
  onOpen,
  onJoin,
  onSignOut,
}: {
  profile: Home;
  space: Home["spaces"][number];
  navigation: ReactNode;
  upload: ReactNode;
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
  notice?: string;
  joining: boolean;
  signingOut: boolean;
  onChange: (spaceId: string) => void;
  onOpen: (
    action: "members" | "create" | "join",
    opener: HTMLButtonElement
  ) => void;
  onJoin: (code: string) => void;
  onSignOut: () => void;
}) {
  const items = profile.spaces.map(({ id, name }) => ({
    value: id,
    label: name === "Personal" ? m["workspace.personal"]() : name,
  }));

  return (
    <ResizableSidebar setWidth={setSidebarWidth} width={sidebarWidth}>
      <SidebarContent>
        <SidebarHeader className="flex-row items-center justify-between p-0">
          <Select
            items={items}
            onValueChange={(value) => {
              if (value !== null) {
                onChange(value);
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
              {items.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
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
            <Button onClick={(event) => onOpen("create", event.currentTarget)}>
              <FolderPlus />
              {m["workspace.create"]()}
            </Button>
            {space.admin && (
              <Button
                onClick={(event) => onOpen("members", event.currentTarget)}
              >
                <Users />
                {m["workspace.members"]()}
              </Button>
            )}
            <Button onClick={(event) => onOpen("join", event.currentTarget)}>
              <Users />
              {m["workspace.join"]()}
            </Button>
            {profile.invites.map((inv) => (
              <Button
                disabled={joining}
                key={inv.id}
                onClick={() => onJoin(inv.id)}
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
              disabled={signingOut}
              onClick={onSignOut}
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
        {notice && <p role="status">{notice}</p>}
      </SidebarFooter>
    </ResizableSidebar>
  );
}
