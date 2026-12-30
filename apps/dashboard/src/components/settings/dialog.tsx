import {
  Button,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@pilot/ui";
import { CatchBoundary } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Suspense, useLayoutEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import type { PageId, SettingsNavigation } from "./navigation";
import { useSettings } from "./navigation";
import { SettingsError, SettingsSkeleton } from "./states";

const item =
  "flex min-h-[44px] sm:min-h-[36px] w-full items-center gap-2 rounded-[14px] px-3 text-left font-normal outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-sub disabled:opacity-50 [&_svg]:size-4 [&_svg]:text-sub hover:[&_svg]:text-ink data-[active=true]:bg-sub/15 data-[active=true]:[&_svg]:text-ink";

export function SettingsTrigger({
  page,
  ...props
}: ComponentProps<typeof Button> & { page?: PageId }) {
  const { openSettings } = useSettings();

  return (
    <Button
      {...props}
      aria-haspopup="dialog"
      onClick={() => openSettings(page)}
    />
  );
}

function NavigationItem({
  page,
  active,
  select,
}: {
  page: SettingsNavigation["visible"][number];
  active: boolean;
  select: () => void;
}) {
  const [truncated, setTruncated] = useState(false);
  const label = page.label?.() ?? page.title();
  const Icon = page.icon;

  return (
    <Tooltip disabled={!truncated}>
      <TooltipTrigger
        render={
          <button
            aria-current={active ? "page" : undefined}
            className={item}
            data-active={active}
            disabled={page.disabled}
            onClick={select}
            type="button"
          />
        }
      >
        {page.leading ?? <Icon aria-hidden />}
        <span
          className="min-w-0 flex-1 truncate"
          ref={(node) => {
            if (node) {
              setTruncated(node.scrollWidth > node.clientWidth);
            }
          }}
        >
          {label}
        </span>
        {page.trailing}
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function SettingsSidebar({
  navigation,
  select,
  className,
  ...props
}: ComponentProps<"nav"> & {
  navigation: SettingsNavigation;
  select: (id: PageId) => void;
}) {
  return (
    <nav
      aria-label={m["preferences.settings"]()}
      className={cn(
        "min-h-0 w-full shrink-0 [scrollbar-width:thin] overflow-y-auto overscroll-contain p-[10px] sm:w-[224px]",
        className
      )}
      data-slot="settings-sidebar"
      {...props}
    >
      <DialogClose className={cn(item, "text-sub hover:text-ink")}>
        <ArrowLeft aria-hidden />
        {m["settings.close"]()}
      </DialogClose>
      {navigation.loading && <SettingsSkeleton />}
      <div className="mt-3 space-y-1">
        {navigation.visible.map((page) => (
          <NavigationItem
            active={navigation.activePage === page}
            key={page.id}
            page={page}
            select={() => select(page.id)}
          />
        ))}
      </div>
    </nav>
  );
}

const touch = "max-sm:size-[44px] focus-visible:ring-2 focus-visible:ring-sub";

export function SettingsContent({
  className,
  children,
  actions,
  description,
  footer,
  title,
  back,
  ...props
}: ComponentProps<"div"> & {
  actions?: ReactNode;
  footer?: ReactNode;
  description?: string;
  back?: () => void;
}) {
  return (
    <div
      className={cn("flex min-h-0 min-w-0 flex-1 flex-col p-[6px]", className)}
      data-slot="settings-content"
      {...props}
    >
      <div className="border-line bg-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] border">
        {title && (
          <header className="flex items-start gap-2 px-2 py-2 sm:px-[16px] sm:py-[14px]">
            {back && (
              <Button
                aria-label={m["space.back"]()}
                className={cn(touch, "sm:hidden")}
                onClick={back}
                size="icon"
              >
                <ArrowLeft aria-hidden />
              </Button>
            )}
            <div className="min-w-0 flex-1 self-center">
              <h2 className="text-[15px] font-medium">{title}</h2>
              {description && <p className="text-sub">{description}</p>}
            </div>
            {actions}
          </header>
        )}
        <div
          className="min-h-0 flex-1 [scrollbar-width:thin] space-y-[24px] overflow-y-auto overscroll-contain px-[16px] pt-2 pb-4"
          data-slot="settings-body"
        >
          {children}
        </div>
        {footer && (
          <footer className="border-line border-t p-4">{footer}</footer>
        )}
      </div>
    </div>
  );
}

function Layout({ navigation }: { navigation: SettingsNavigation }) {
  const {
    activePage,
    activeSubpage,
    navigateBack,
    navigateTo,
    openDetail,
    entity,
  } = navigation;
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(activeSubpage);
  const saved = useRef(0);
  const destination = activeSubpage ?? activePage;
  const key = JSON.stringify([activePage?.id, activeSubpage?.id, entity]);

  useLayoutEffect(() => {
    const panel = root.current;
    const old = previous.current;
    previous.current = activeSubpage;

    if (!panel) {
      return;
    }

    if (old && !activeSubpage) {
      panel
        .querySelector('[data-slot="settings-body"]')
        ?.scrollTo(0, saved.current);
      panel
        .querySelector<HTMLElement>(`[data-detail="${old.id}"]`)
        ?.focus({ preventScroll: true });
    } else if (
      activeSubpage ||
      menu ||
      window.matchMedia("(max-width: 639px)").matches
    ) {
      panel
        .querySelector<HTMLElement>(
          menu ? "nav [aria-current]" : "header button"
        )
        ?.focus();
    }
  }, [activeSubpage, menu]);

  function detail(...args: Parameters<typeof openDetail>) {
    saved.current =
      root.current?.querySelector('[data-slot="settings-body"]')?.scrollTop ??
      0;
    openDetail(...args);
  }

  const Page = destination?.component;

  return (
    <div
      className={cn("flex min-h-0 min-w-0 flex-1", activeSubpage && "flex-col")}
      ref={root}
    >
      {activeSubpage ? (
        <header className="flex items-center gap-2 px-3 pt-2">
          <Button
            aria-label={m["space.back"]()}
            className={touch}
            onClick={navigateBack}
            size="icon"
          >
            <ArrowLeft aria-hidden />
          </Button>
          <span className="text-sub truncate">{activePage?.title()}</span>
          <span className="text-sub">/</span>
          <h2 className="min-w-0 flex-1 truncate font-medium">
            {activeSubpage.title()}
          </h2>
        </header>
      ) : (
        <SettingsSidebar
          className={menu ? "" : "max-sm:hidden"}
          navigation={navigation}
          select={(id) => {
            setMenu(false);
            navigateTo(id);
          }}
        />
      )}
      <SettingsContent
        back={() => setMenu(true)}
        className={menu && !activeSubpage ? "max-sm:hidden" : undefined}
        description={destination?.description?.()}
        key={key}
        title={
          activeSubpage
            ? undefined
            : (activePage?.title() ?? m["preferences.settings"]())
        }
      >
        <CatchBoundary errorComponent={SettingsError} getResetKey={() => key}>
          <Suspense fallback={<SettingsSkeleton />}>
            {Page ? (
              <Page
                account={navigation.account}
                entity={entity}
                openDetail={detail}
              />
            ) : (
              <SettingsSkeleton />
            )}
          </Suspense>
        </CatchBoundary>
      </SettingsContent>
    </div>
  );
}

export function SettingsDialog({
  navigation,
  ...props
}: { navigation: SettingsNavigation } & Pick<
  ComponentProps<typeof DialogContent>,
  "finalFocus" | "className"
>) {
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          navigation.closeSettings();
        }
      }}
      open={navigation.isOpen}
    >
      <DialogContent
        {...props}
        className={cn(
          "bg-bg text-ink flex h-[608px] max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-[24px] p-0 text-[13px] shadow-lg [--brand:var(--sub)] motion-reduce:duration-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:w-full max-sm:max-w-full max-sm:rounded-none max-sm:pt-[env(safe-area-inset-top)] max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-[896px]",
          props.className
        )}
        overlayClassName="bg-black/20 backdrop-blur-none [[data-theme=dark]_&]:bg-black/50"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">
          {m["preferences.settings"]()}
        </DialogTitle>
        <Layout navigation={navigation} />
      </DialogContent>
    </Dialog>
  );
}
