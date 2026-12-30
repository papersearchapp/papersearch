import { Dialog, DialogContent, DialogTitle } from "@pilot/ui";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import type { DocumentEntry, Space } from "./documents-list";

export type Panel = "credits" | DocumentEntry;

export interface Account {
  allowance?: number;
  credits?: number;
  email: string;
  name: string;
}
interface SidebarDialogProps {
  account: Account;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  panel: Panel;
  space: Space | undefined;
}

export function SidebarDialog({
  account,
  panel,
  open,
  onOpenChange,
  space,
}: SidebarDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className="workspace-ui data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity"
        closeLabel={m["common.close"]()}
      >
        {panel === "credits" &&
          account.credits !== undefined &&
          account.allowance && (
            <>
              <DialogTitle>{m["sidebar.credits"]()}</DialogTitle>
              <div className="flex items-baseline justify-between">
                <span className="text-sub">{m["sidebar.remaining"]()}</span>
                <span className="text-lg tabular-nums">
                  {account.credits.toLocaleString(getLocale())} /{" "}
                  {account.allowance.toLocaleString(getLocale())}
                </span>
              </div>
              <div className="bg-hover h-2 rounded-full">
                <div
                  className="bg-ink h-full rounded-full"
                  style={{
                    width: `${(account.credits / account.allowance) * 100}%`,
                  }}
                />
              </div>
            </>
          )}
        {space && typeof panel !== "string" && (
          <>
            <DialogTitle>{m["sidebar.details"]()}</DialogTitle>
            <div>
              <p className="font-medium">{panel[1]}</p>
              <p className="text-sub">
                {space.name} · {m["sidebar.added"]()}{" "}
                {new Date(panel[2]).toLocaleDateString(getLocale(), {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
