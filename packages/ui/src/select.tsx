// Adapted from shadcn/ui Select (New York, MIT). See LICENSE-shadcn.md.
"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";

import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import type { PrimitiveProps } from "./primitive-props";

const Select = SelectPrimitive.Root;

function SelectValue({
  ...props
}: PrimitiveProps<typeof SelectPrimitive.Value>) {
  return (
    <SelectPrimitive.Value
      className="flex-1 truncate"
      data-slot="select-value"
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: PrimitiveProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default";
}) {
  return (
    <SelectPrimitive.Trigger
      className={`hover:bg-hover data-popup-open:bg-hover [&_svg]:text-sub flex items-center gap-2 text-left font-[550] data-[size=sm]:rounded-lg data-[size=sm]:px-[9px] data-[size=sm]:py-[6px] ${className ?? ""}`}
      data-size={size}
      data-slot="select-trigger"
      {...props}
    >
      {children}
      <SelectPrimitive.Icon>
        <ChevronDownIcon />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,

  align = "start",
  ...props
}: PrimitiveProps<typeof SelectPrimitive.Popup> &
  Pick<SelectPrimitive.Positioner.Props, "align">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        align={align}
        alignItemWithTrigger={false}
        className="z-[100]"
        collisionPadding={8}
        sideOffset={5}
      >
        <SelectPrimitive.Popup
          className={`border-line bg-surface text-ink z-[100] max-h-[min(350px,var(--available-height))] max-w-[min(360px,var(--available-width))] min-w-[min(var(--available-width),max(10rem,var(--anchor-width)))] overflow-hidden rounded-xl border shadow-xl ${className ?? ""}`}
          data-slot="select-content"
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List className="max-h-[inherit] overflow-y-auto p-1">
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: PrimitiveProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={`data-highlighted:bg-hover relative flex cursor-pointer items-center rounded-lg py-2 pr-[34px] pl-[10px] wrap-anywhere outline-none select-none data-selected:font-semibold ${className ?? ""}`}
      data-slot="select-item"
      {...props}
    >
      <span
        className="text-brand absolute right-[9px]"
        data-slot="select-item-indicator"
      >
        <SelectPrimitive.ItemIndicator>
          <CheckIcon />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: PrimitiveProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      className={`flex h-6 items-center justify-center ${className ?? ""}`}
      data-slot="select-scroll-up-button"
      {...props}
    >
      <ChevronUpIcon />
    </SelectPrimitive.ScrollUpArrow>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: PrimitiveProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      className={`flex h-6 items-center justify-center ${className ?? ""}`}
      data-slot="select-scroll-down-button"
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  );
}

export {
  Select,
  SelectContent,
  SelectItem,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectTrigger,
  SelectValue,
};
