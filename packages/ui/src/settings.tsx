import { Switch } from "@base-ui/react/switch";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useId } from "react";
import { Button } from "./button";
import { cn } from "./cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

type Block = Omit<ComponentProps<"div">, "title"> & {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
};

export function SettingsSection({
  className,
  children,
  ...props
}: ComponentProps<"section">) {
  return (
    <section
      className={cn("divide-line border-line divide-y border-y", className)}
      data-slot="settings-section"
      {...props}
    >
      {children}
    </section>
  );
}

type Row = Block & { labelId?: string; top?: boolean };

export function SettingsRow({
  title,
  description,
  labelId,
  top,
  className,
  children,
  ...props
}: Row) {
  return (
    <div
      className={cn(
        "grid min-h-[56px] gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]",
        !top && "items-center",
        className
      )}
      data-slot="settings-row"
      {...props}
    >
      <div>
        <div className="font-normal" id={labelId}>
          {title}
        </div>
        {description && (
          <p className="text-sub mt-1" id={labelId && `${labelId}-hint`}>
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

export function SettingsSwitch({
  title,
  description,
  control,
  ...props
}: Row & { control?: ComponentProps<typeof Switch.Root> }) {
  const id = useId();

  return (
    <SettingsRow
      {...props}
      description={description}
      labelId={id}
      title={title}
    >
      <Switch.Root
        aria-describedby={description ? `${id}-hint` : undefined}
        aria-labelledby={id}
        className="group bg-control-border/50 focus-visible:ring-sub flex h-[22px] w-[38px] items-center rounded-full p-[3px] focus-visible:ring-2 disabled:opacity-50 data-checked:bg-blue-600"
        {...control}
      >
        <Switch.Thumb className="size-4 rounded-full bg-white group-data-checked:translate-x-4 motion-safe:transition-transform" />
      </Switch.Root>
    </SettingsRow>
  );
}

export function SettingsSelect({
  title,
  description,
  items,
  leading,
  value,
  defaultValue,
  onValueChange,
  ...props
}: Row & {
  items: { label: string; value: string }[];
  leading?: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
}) {
  const id = useId();

  return (
    <SettingsRow
      {...props}
      description={description}
      labelId={id}
      title={title}
    >
      <Select
        defaultValue={defaultValue}
        items={items}
        onValueChange={onValueChange}
        value={value}
      >
        <SelectTrigger
          aria-describedby={description ? `${id}-hint` : undefined}
          aria-labelledby={id}
          className="focus-visible:ring-sub border-line bg-bg min-w-[min(10rem,100%)] justify-between justify-self-start border font-normal! focus-visible:ring-2"
          size="sm"
        >
          {leading}
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end" className="text-[13px] [--brand:var(--sub)]">
          {items.map((item) => (
            <SelectItem
              className="data-selected:font-medium!"
              key={item.value}
              value={item.value}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}

const banner = cva("flex items-center gap-3 rounded-xl border p-3", {
  variants: {
    variant: {
      default: "border-line",
      info: "border-line bg-bg text-sub",
      success: "bg-success-bg text-success-text border-transparent",
      warning: "border-brand/20 bg-brand/5 text-brand",
      destructive: "border-error-border bg-error-bg text-error-text",
    },
  },
  defaultVariants: { variant: "default" },
});

export function SettingsBanner({
  variant,
  title,
  description,
  action,
  icon,
  dismiss,
  className,
  children,
  ...props
}: Block &
  VariantProps<typeof banner> & {
    icon?: ReactNode;
    dismiss?: { label: string; onClick: () => void };
  }) {
  return (
    <div
      className={cn(banner({ variant }), className)}
      data-slot="settings-banner"
      role={variant === "destructive" ? "alert" : "status"}
      {...props}
    >
      {icon}
      <div className="min-w-0 flex-1">
        {title && <div className="font-medium">{title}</div>}
        {description}
        {children}
      </div>
      {action}
      {dismiss && (
        <Button
          aria-label={dismiss.label}
          onClick={dismiss.onClick}
          size="icon"
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
