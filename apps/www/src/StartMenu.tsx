import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@papersearch/ui";
import { LogIn, Server, UserPlus } from "lucide-react";
import { useState } from "react";

const icons = { register: UserPlus, login: LogIn, hosting: Server };

interface StartMenuProps {
  label: string;
  links: { action: keyof typeof icons; href: string; title: string }[];
  optionsLabel: string;
}

export function StartMenu({ label, optionsLabel, links }: StartMenuProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div className="flex h-12 items-stretch gap-[3px] text-(--surface)">
      <a
        className="flex items-center rounded-l-[24px] rounded-r-[4px] bg-(--ink) pr-4 pl-5 hover:opacity-85"
        href={links[0].href}
      >
        {label}
      </a>
      <DropdownMenu
        onOpenChange={(open, details) =>
          setHovered(open && details.reason === "trigger-hover")
        }
      >
        <DropdownMenuTrigger
          aria-label={optionsLabel}
          className="group grid w-11 cursor-pointer place-items-center rounded-l-[4px] rounded-r-[24px] bg-(--ink) hover:opacity-85 data-popup-open:opacity-85"
          openOnHover
        >
          <svg
            aria-hidden="true"
            className="mr-1 group-data-popup-open:rotate-90 motion-safe:transition-transform"
            fill="none"
            height="18"
            viewBox="0 0 20 20"
            width="18"
          >
            <path
              d="m8 5 5 5-5 5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className={`min-w-44 border [--dropdown-border:1px] ${hovered ? "start-menu-hover" : ""}`}
          onKeyDownCapture={() => setHovered(false)}
        >
          {links.map(({ action, href, title }) => (
            <DropdownMenuLinkItem
              className="data-highlighted:bg-(--hover)"
              href={href}
              icon={icons[action]}
              key={action}
            >
              {title}
            </DropdownMenuLinkItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
