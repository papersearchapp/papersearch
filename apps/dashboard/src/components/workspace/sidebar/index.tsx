import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@pilot/ui";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import {
  ChevronDown,
  Coins,
  FilePlus2,
  LogOut,
  PanelLeft,
  Plug,
  Search,
  Settings,
  SquarePen,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import type { DocumentEntry, Space } from "./documents-list";
import { DocumentsList } from "./documents-list";

import { ResizableSidebar } from "./resizable-sidebar";
import type { Account, Panel } from "./sidebar-dialog";
import { SidebarDialog } from "./sidebar-dialog";
import { SpaceSwitcher } from "./space-switcher";

interface SidebarProps {
  account: Account;
  onChat?: () => void;
  onLogout: () => void;
  onSettings: () => void;
  onSpaceChange: (id: string) => void;
  previewEntries?: DocumentEntry[];
  space: Space;
  spaces: readonly Space[];
}

export function WorkspaceLayout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children?: ReactNode;
}) {
  return (
    <SidebarProvider className="workspace-ui workspace-preview h-dvh">
      {sidebar}
      <main className="bg-bg border-line min-w-0 flex-1 overflow-auto overscroll-y-none [.workspace-sidebar:not(.hidden)~&]:rounded-l-[22px] [.workspace-sidebar:not(.hidden)~&]:border-l">
        {children}
      </main>
    </SidebarProvider>
  );
}

export function Sidebar({
  account,
  space,
  onSpaceChange,
  spaces,
  onSettings,
  onLogout,
  onChat,
  previewEntries,
}: SidebarProps) {
  const { open, setOpen } = useSidebar();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { documentId, chatId } = useParams({ strict: false });
  const home = space.documents ? "/mockup" : "/";
  const create = space.documents
    ? "/mockup/documents/create"
    : "/documents/create";
  const integrations = space.documents
    ? "/mockup/integrations"
    : "/integrations";

  const [query, setQuery] = useState<string | null>(null);
  const [pinsBySpace, setPinsBySpace] = useState<
    Record<string, DocumentEntry[]>
  >({});
  const [panel, setPanel] = useState<Panel>("credits");
  const [panelOpen, setPanelOpen] = useState(false);

  function showPanel(next: Panel) {
    setPanel(next);
    setPanelOpen(true);
  }

  const pins = pinsBySpace[space.id] ?? [];
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSearch(query?.trim().toLowerCase() ?? ""),
      query ? 350 : 0
    );

    return () => window.clearTimeout(timer);
  }, [query]);

  const focusSearch = useCallback((input: HTMLInputElement | null) => {
    input?.focus();
  }, []);

  const toggle = (
    <Button
      aria-expanded={open}
      aria-label={m["sidebar.toggle"]()}
      className="text-sub hover:text-ink size-9 [&>svg]:size-5"
      onClick={() => setOpen(!open)}
      size="icon"
    >
      <PanelLeft />
    </Button>
  );

  return (
    <>
      {!open && <div className="bg-bg p-3">{toggle}</div>}
      <ResizableSidebar>
        <SidebarHeader className="gap-2 px-2.5 pt-2.5 pb-0">
          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`${m["sidebar.account"]()} · ${account.name}`}
                className="hover:bg-hover data-popup-open:bg-hover flex h-10 min-w-0 items-center gap-2 rounded-[10px] px-3"
              >
                <span className="truncate text-[15px] font-medium">
                  {account.name}
                </span>
                <ChevronDown className="text-sub size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="workspace-ui workspace-menu w-60 border text-[14px]"
              >
                <DropdownMenuItem icon={Settings} onClick={onSettings}>
                  {m["preferences.settings"]()}
                </DropdownMenuItem>
                {account.credits !== undefined && account.allowance && (
                  <DropdownMenuItem
                    icon={Coins}
                    onClick={() => showPanel("credits")}
                  >
                    <span className="flex items-center justify-between">
                      {m["sidebar.credits"]()}
                      <span className="text-sub tabular-nums">
                        {account.credits.toLocaleString(getLocale())}
                      </span>
                    </span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem icon={LogOut} onClick={onLogout}>
                  {m["auth.signout"]()}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              aria-expanded={query !== null}
              aria-label={m["sidebar.search"]()}
              className="text-sub hover:text-ink ml-auto size-9 [&>svg]:size-5"
              onClick={() => setQuery(query === null ? "" : null)}
              size="icon"
            >
              {query === null ? <Search /> : <X />}
            </Button>
            {toggle}
          </div>
          <SidebarMenu>
            {(
              [
                [home, SquarePen, "Chat"],
                [create, FilePlus2, m["sidebar.createDocument"]()],
                [integrations, Plug, m["sidebar.integrations"]()],
              ] as const
            ).map(([to, Icon, label]) => (
              <SidebarMenuItem key={to}>
                <SidebarMenuButton
                  className="h-9 gap-2.5 rounded-[10px] px-3 text-[14px] [&>svg]:size-[16px]"
                  isActive={pathname === to || (to === home && !!chatId)}
                  render={
                    <Link
                      activeOptions={{ exact: true }}
                      onClick={() => {
                        setQuery(null);

                        if (to === home && pathname === home) {
                          onChat?.();
                        }
                      }}
                      to={to}
                    />
                  }
                >
                  <Icon />
                  {label}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
          {query !== null && (
            <input
              aria-label={m["sidebar.search"]()}
              className="bg-hover h-9 rounded-[10px] px-3"
              maxLength={512}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setQuery(null);
                }
              }}
              placeholder={m["sidebar.search"]()}
              ref={focusSearch}
              type="search"
              value={query}
            />
          )}
          <h2 className="text-sub mt-3 px-3 text-[13px] leading-5 font-medium">
            {m["sidebar.documents"]()}
          </h2>
        </SidebarHeader>
        <DocumentsList
          active={documentId}
          key={JSON.stringify([space.id, search, pins.map(([id]) => id)])}
          onPin={(document) =>
            setPinsBySpace((current) => ({
              ...current,
              [space.id]: pins.some(([id]) => id === document[0])
                ? pins.filter(([id]) => id !== document[0])
                : [...pins, document],
            }))
          }
          pins={pins}
          previewEntries={previewEntries}
          search={search}
          showPanel={showPanel}
          space={space}
        />
        <SpaceSwitcher
          onSwitch={(id) => {
            setQuery(null);
            onSpaceChange(id);

            if (documentId || chatId) {
              navigate({ to: home, replace: true });
            }
          }}
          space={space}
          spaces={spaces}
        />
      </ResizableSidebar>
      <SidebarDialog
        account={account}
        onOpenChange={setPanelOpen}
        open={panelOpen}
        panel={panel}
        space={space}
      />
    </>
  );
}
