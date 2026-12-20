import type { Paper } from "@papersearch/contracts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
  const label = m["document.documentActions"]({ name: paper.name });

  function run(operation: "delete" | "metadata") {
    fail("");
    action.mutate(operation, {
      onError: (error) => fail(message(error)),
    });
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={label}
          className="border-line bg-surface shadow-control hover:bg-hover data-popup-open:bg-hover absolute top-[6px] right-[6px] grid size-8 place-items-center rounded-[9px] border group-data-[list=true]:top-[calc(50%-16px)] group-data-[list=true]:border-0 group-data-[list=true]:shadow-none [&_svg]:size-5"
          ref={trigger}
          title={label}
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          aria-describedby={busy ? busyHint : undefined}
          finalFocus={!confirming}
        >
          {busy && (
            <DropdownMenuLabel className="max-w-56" id={busyHint}>
              {m["errors.documentBusy"]()}
            </DropdownMenuLabel>
          )}
          <DropdownMenuItem
            disabled={busy}
            icon={RefreshCw}
            onClick={() => run("metadata")}
          >
            {m["document.reclassify"]()}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={busy}
            icon={Trash2}
            onClick={() => confirm(true)}
            variant="destructive"
          >
            {m["document.removeDocument"]()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog onOpenChange={confirm} open={confirming}>
        <AlertDialogContent finalFocus={trigger}>
          <AlertDialogTitle>{m["document.confirmRemoval"]()}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {m["document.removalWarning"]({ name: paper.name })}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{m["common.cancel"]()}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => run("delete")}
              variant="destructive"
            >
              {m["document.removeDocument"]()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
