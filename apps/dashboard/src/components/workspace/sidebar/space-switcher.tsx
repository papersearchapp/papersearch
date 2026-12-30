import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SidebarFooter,
} from "@pilot/ui";
import { useNavigate } from "@tanstack/react-router";
import { ChevronsUpDown, Plus } from "lucide-react";
import { m } from "@/paraglide/messages";
import type { Space } from "./documents-list";

export function SpaceSwitcher({
  space,
  spaces,
  onSwitch,
}: {
  space: Space;
  spaces: readonly Space[];
  onSwitch: (id: string) => void;
}) {
  const navigate = useNavigate();

  return (
    <SidebarFooter className="p-2.5">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${m["sidebar.space"]()} · ${space.name}`}
          className="hover:bg-hover data-popup-open:bg-hover flex h-10 items-center gap-2.5 rounded-[10px] px-3"
        >
          <span className="truncate text-[14px] font-medium">{space.name}</span>
          <ChevronsUpDown className="text-sub ml-auto size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="workspace-ui workspace-menu w-(--anchor-width) border text-[14px]"
          side="top"
        >
          <DropdownMenuRadioGroup onValueChange={onSwitch} value={space.id}>
            {spaces.map((item) => (
              <DropdownMenuRadioItem key={item.id} value={item.id}>
                {item.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <div className="shrink-0 py-1.5">
            <DropdownMenuSeparator />
          </div>
          <DropdownMenuItem
            icon={Plus}
            onClick={() =>
              navigate({
                to: "/auth/create-space",
                state: { fromSpaceSwitcher: true },
              })
            }
          >
            {m["space.create"]()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarFooter>
  );
}
