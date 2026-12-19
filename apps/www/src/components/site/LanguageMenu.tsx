import { Menu } from "@base-ui/react/menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@papersearch/ui";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useRef } from "react";
import type { Locale } from "../../paraglide/runtime.js";

interface LanguageMenuProps {
  current: Locale;
  label: string;
  languages: { locale: Locale; name: string }[];
}

export function LanguageMenu({ current, label, languages }: LanguageMenuProps) {
  const selection = useRef<HTMLInputElement>(null);
  const active = languages.find(({ locale }) => locale === current);

  return (
    <form method="post">
      <input
        defaultValue={current}
        name="locale"
        ref={selection}
        type="hidden"
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          className="group border-line flex h-10 min-w-36 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm hover:bg-(--hover) data-popup-open:bg-(--hover)"
          type="button"
        >
          <Globe aria-hidden="true" size={16} />
          <span className="sr-only">{label} </span>
          {active?.name}
          <ChevronDown
            aria-hidden="true"
            className="text-sub ml-auto group-data-popup-open:rotate-180 motion-safe:transition-transform"
            size={16}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          aria-label={label}
          className="min-w-36 rounded-2xl border"
        >
          <Menu.RadioGroup
            onValueChange={(locale) => {
              const input = selection.current;
              if (input && locale !== current) {
                input.value = locale;
                input.form?.requestSubmit();
              }
            }}
            value={current}
          >
            {languages.map(({ locale, name }) => (
              <Menu.RadioItem
                className="flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 data-highlighted:bg-(--hover)"
                key={locale}
                lang={locale}
                value={locale}
              >
                {name}
                <Menu.RadioItemIndicator>
                  <Check aria-hidden="true" className="text-brand" size={16} />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </form>
  );
}
