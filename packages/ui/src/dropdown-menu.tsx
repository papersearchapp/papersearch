"use client";

import { Menu } from "@base-ui/react/menu";
import type { LucideIcon } from "lucide-react";
import { cn } from "./cn";
import type { PrimitiveProps } from "./primitive-props";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({
  align = "end",
  className,
  ...props
}: PrimitiveProps<typeof Menu.Popup> & {
  align?: Menu.Positioner.Props["align"];
}) {
  return (
    <Menu.Portal>
      <Menu.Positioner
        align={align}
        className="z-50"
        collisionPadding={8}
        sideOffset={5}
      >
        <Menu.Popup
          className={cn(
            "border-line bg-surface text-ink flex max-h-(--available-height) w-max max-w-(--available-width) flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-3xl border-2 p-1 text-sm shadow-lg",
            "origin-(--transform-origin) motion-safe:transition-[scale,opacity] motion-safe:duration-150 motion-safe:ease-out motion-safe:data-starting-style:scale-95 motion-safe:data-starting-style:opacity-0",
            className
          )}
          {...props}
        />
      </Menu.Positioner>
    </Menu.Portal>
  );
}

const itemStyles = cn(
  "grid min-h-9 shrink-0 cursor-pointer grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-lg px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 data-disabled:pointer-events-none data-disabled:opacity-50",
  "first:rounded-t-[calc(var(--radius-3xl)-0.25rem-var(--dropdown-border,2px))] last:rounded-b-[calc(var(--radius-3xl)-0.25rem-var(--dropdown-border,2px))]"
);

export function DropdownMenuLinkItem({
  children,
  className,
  icon: Icon,
  ...props
}: PrimitiveProps<typeof Menu.LinkItem> & { icon: LucideIcon }) {
  return (
    <Menu.LinkItem
      className={cn(itemStyles, "data-highlighted:bg-brand/10", className)}
      {...props}
    >
      <Icon aria-hidden="true" className="size-4" />
      <span className="wrap-anywhere">{children}</span>
    </Menu.LinkItem>
  );
}

export function DropdownMenuItem({
  children,
  className,
  icon: Icon,
  shortcut,
  variant = "default",
  ...props
}: PrimitiveProps<typeof Menu.Item> & {
  icon?: LucideIcon;
  shortcut?: string;
  variant?: "default" | "destructive";
}) {
  return (
    <Menu.Item
      className={cn(
        itemStyles,
        variant === "destructive"
          ? "text-error-text data-highlighted:bg-error-bg"
          : "data-highlighted:bg-brand/10",
        className
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden="true" className="size-4" />}
      <span className="col-start-2 wrap-anywhere">{children}</span>
      {shortcut && (
        <kbd className="text-sub ml-2 font-sans text-xs">{shortcut}</kbd>
      )}
    </Menu.Item>
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: PrimitiveProps<"p">) {
  return (
    <p
      className={cn("text-sub shrink-0 px-3 py-2 text-xs", className)}
      {...props}
    />
  );
}

export function DropdownMenuSeparator() {
  return <Menu.Separator className="bg-line -mx-1 h-px shrink-0" />;
}
