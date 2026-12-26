import { Button } from "@papersearch/ui";
import { IconX } from "@tabler/icons-react";
import type { ComponentProps } from "react";
import { Inspector } from "../../library/inspector";
import { m } from "../../paraglide/messages";

export function WorkspaceInspector({
  paper: current,
  rows,
  select,
  spaceId,
}: ComponentProps<typeof Inspector>) {
  return (
    <aside className="border-line bg-surface flex min-w-0 flex-col overflow-auto border-l max-md:max-h-[48dvh] max-md:border-t [&_details_p]:my-3 [&_section]:p-[23px] [&_section]:wrap-anywhere [&_section>*]:mb-[15px] [&_summary]:font-[550]">
      <header className="bg-surface sticky top-0 z-10 pr-3">
        <h2
          className="min-w-0 truncate text-sm font-medium"
          title={current.name}
        >
          {current.name}
        </h2>
        <Button
          aria-label={m["document.closeDetails"]()}
          className="shrink-0"
          onClick={() => select("")}
          size="icon"
          title={m["document.closeDetails"]()}
        >
          <IconX />
        </Button>
      </header>
      <Inspector
        key={current.id + current.status}
        paper={current}
        rows={rows}
        select={select}
        spaceId={spaceId}
      />
    </aside>
  );
}
