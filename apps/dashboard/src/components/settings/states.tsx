import { Button, cn, SettingsBanner, Skeleton } from "@pilot/ui";
import type { ComponentProps, ReactNode } from "react";
import { m } from "@/paraglide/messages";

export function SettingsEmpty({
  icon,
  title,
  description,
  children,
  className,
  ...props
}: ComponentProps<"div"> & { icon?: ReactNode; description?: string }) {
  return (
    <div
      className={cn(
        "text-sub flex flex-col items-center gap-2 py-16 text-center",
        className
      )}
      data-slot="settings-empty"
      {...props}
    >
      {icon}
      <h3 className="text-ink font-medium">{title}</h3>
      {description}
      {children}
    </div>
  );
}

export function SettingsSkeleton({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      aria-busy="true"
      className={cn("space-y-5", className)}
      data-slot="settings-skeleton"
      {...props}
    >
      {["a", "b", "c"].map((key) => (
        <div className="flex items-center justify-between gap-2 py-3" key={key}>
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-6 w-1/5" />
        </div>
      ))}
    </div>
  );
}

export function SettingsError({ reset }: { reset: () => void }) {
  return (
    <SettingsBanner
      action={
        <Button className="text-ink" onClick={reset} variant="outline">
          {m["settings.retry"]()}
        </Button>
      }
      variant="destructive"
    >
      {m["settings.error"]()}
    </SettingsBanner>
  );
}
