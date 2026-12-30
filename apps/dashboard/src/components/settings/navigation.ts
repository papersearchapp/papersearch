import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Bell, Settings2, UserRound } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { lazy } from "react";
import { m } from "@/paraglide/messages";

export interface SettingsContext {
  account?: { name: string; email: string; mfaAccount?: string };
  showWorkspace: boolean;
}
export interface SettingsPageProps {
  account?: SettingsContext["account"];
  entity?: string;
  openDetail: (id: DetailId, entity?: string) => void;
}
interface Destination {
  component: ComponentType<SettingsPageProps>;
  description?: () => string;
  id: string;
  isVisible?: (context: SettingsContext) => boolean;
  title: () => string;
}

type Page = Destination & {
  icon: LucideIcon;
  label?: () => string;
  leading?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
  details?: readonly Destination[];
};

const accountDetails = [
  {
    id: "security",
    isVisible: (context: SettingsContext) => !context.account,
    title: m["settings.security"],
    component: lazy(() => import("./security")),
  },
] as const;
export const settingsPages = [
  {
    id: "general",
    title: m["settings.general"],
    icon: Settings2,
    component: lazy(() => import("./general")),
  },
  {
    id: "account",
    title: m["sidebar.account"],
    icon: UserRound,
    component: lazy(() => import("./account")),
    details: accountDetails,
  },
  {
    id: "notifications",
    title: m["settings.notifications"],
    icon: Bell,
    isVisible: (context) => context.showWorkspace,
    component: lazy(() => import("./notifications")),
  },
] as const satisfies readonly Page[];

type Registered = (typeof settingsPages)[number];
export type PageId = Registered["id"];
type DetailId = (typeof accountDetails)[number]["id"];
type Entry = Page & { id: PageId };

export function resolveSettings(
  search: Record<string, unknown>,
  context: SettingsContext | null
) {
  const pages: readonly Entry[] = settingsPages;
  const visible = pages.filter(
    (page) => context && (page.isVisible?.(context) ?? true)
  );
  const allowed = visible.filter((page) => !page.disabled);
  const activePage =
    allowed.find((page) => page.id === search.settings) ?? allowed[0];
  const activeSubpage =
    activePage?.id === search.settings
      ? activePage?.details?.find(
          (item) =>
            item.id === search.detail &&
            context &&
            (item.isVisible?.(context) ?? true)
        )
      : undefined;

  return {
    visible,
    activePage,
    activeSubpage,
    isOpen: search.settings !== undefined && (context === null || !!activePage),
    entity:
      activeSubpage &&
      (typeof search.id === "string" || typeof search.id === "number")
        ? String(search.id)
        : undefined,
  };
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    settingsDepth?: number;
  }
}

const preview = { showWorkspace: true };

export function useSettings(context: SettingsContext | null = preview) {
  const router = useRouter();
  const navigate = useNavigate();
  const location = useLocation();
  const search: Record<string, unknown> = location.search;
  const current = resolveSettings(search, context);
  const depth = location.state.settingsDepth ?? 0;

  function visit(settings?: PageId, detail?: DetailId, id?: string) {
    const next = {
      ...search,
      settings,
      detail,
      id: detail || search.detail !== undefined ? id : search.id,
    };
    const target = resolveSettings(next, context);

    if (settings && !target.activePage) {
      return;
    }

    const push =
      !!settings &&
      (!current.isOpen ||
        (!!target.activeSubpage && !current.activeSubpage && depth === 1));

    void navigate({
      to: ".",
      search: {
        ...next,
        settings: settings ? target.activePage?.id : undefined,
        detail: target.activeSubpage?.id,
      },
      replace: !push,
      resetScroll: false,
      state: (prev) => ({
        ...prev,
        settingsDepth: settings ? depth + Number(push) : undefined,
      }),
    });
  }

  function closeSettings() {
    if (depth) {
      router.history.go(-depth);
      return;
    }

    visit();
  }

  function navigateBack() {
    if (depth === 2) {
      router.history.back();
      return;
    }

    visit(current.activePage?.id);
  }

  function openSettings(page: PageId = "general") {
    visit(page);
  }

  function openDetail(detail: DetailId, entity?: string) {
    visit(current.activePage?.id, detail, entity);
  }

  return {
    ...current,
    account: context?.account,
    loading: context === null,
    openSettings,
    closeSettings,
    navigateBack,
    navigateTo: openSettings,
    openDetail,
  };
}

export type SettingsNavigation = ReturnType<typeof useSettings>;
