import { Menu } from "@base-ui/react/menu";
import type { Paper } from "@papersearch/contracts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@papersearch/ui";
import { Ellipsis, RefreshCw, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { message } from "../lib/result";
import { m } from "../paraglide/messages";
import { useDocumentAction } from "./queries";
import { pending } from "./status";

export function DocumentActions({
  paper,
  spaceId,
  onDelete,
  fail,
}: {
  paper: Paper;
  spaceId: string;
  onDelete: () => void;
  fail: (reason: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const busyHint = useId();

  const [confirming, confirm] = useState(false);
  const action = useDocumentAction(spaceId, paper.id, onDelete);
  const busy = pending(paper) || action.isPending;
  const label = m.documentActions({ name: paper.name });

  function run(operation: "delete" | "metadata") {
    fail("");
    action.mutate(operation, {
      onError: (error) => fail(message(error)),
    });
  }

  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger
          aria-label={label}
          className="border-line bg-surface shadow-control hover:bg-hover data-popup-open:bg-hover absolute top-[6px] right-[6px] grid size-8 place-items-center rounded-[9px] border group-data-[list=true]:top-[calc(50%-16px)] group-data-[list=true]:border-0 group-data-[list=true]:shadow-none [&_svg]:size-5"
          ref={trigger}
          title={label}
        >
          <Ellipsis />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            align="end"
            className="z-50"
            collisionPadding={8}
            sideOffset={5}
          >
            <Menu.Popup
              aria-describedby={busy ? busyHint : undefined}
              className="border-line bg-surface z-50 rounded-xl border p-[5px] shadow-xl [&_[role=menuitem]]:flex [&_[role=menuitem]]:cursor-pointer [&_[role=menuitem]]:items-center [&_[role=menuitem]]:gap-[10px] [&_[role=menuitem]]:rounded-lg [&_[role=menuitem]]:px-3 [&_[role=menuitem]]:py-[9px] [&_[role=menuitem]]:outline-none"
              finalFocus={!confirming}
            >
              {busy && (
                <p className="max-w-56 px-3 py-2" id={busyHint}>
                  {m.documentBusy()}
                </p>
              )}
              <Menu.Item
                className="data-highlighted:bg-hover data-disabled:pointer-events-none data-disabled:opacity-50"
                disabled={busy}
                onClick={() => run("metadata")}
              >
                <RefreshCw />
                {m.reclassify()}
              </Menu.Item>
              <Menu.Item
                className="text-error-text data-highlighted:bg-error-bg data-disabled:pointer-events-none data-disabled:opacity-50"
                disabled={busy}
                onClick={() => confirm(true)}
              >
                <Trash2 />
                {m.removeDocument()}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <AlertDialog onOpenChange={confirm} open={confirming}>
        <AlertDialogContent finalFocus={trigger}>
          <AlertDialogTitle>{m.confirmRemoval()}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {m.removalWarning({ name: paper.name })}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.cancel()}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => run("delete")}
              variant="destructive"
            >
              {m.removeDocument()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
