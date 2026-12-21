import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@papersearch/ui";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Languages, Settings, SunMoon } from "lucide-react";

import { EnrollmentProvider } from "@/components/mfa/enrollment-context";
import { applyTheme, useTheme } from "@/components/preferences";
import { home } from "@/lib/home";
import { setLocale } from "@/lib/locale";
import { m } from "@/paraglide/messages";
import { getLocale, locales } from "@/paraglide/runtime";

export const Route = createFileRoute("/auth")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  component: AuthLayout,
});

const languageNames = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
};

function AuthLayout() {
  const theme = useTheme();
  return (
    <>
      <a className="auth-brand" href={home}>
        Papersearch
        <img
          alt=""
          className="size-[1cap] in-data-[theme=dark]:invert"
          src="/icon.svg"
        />
      </a>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={m["preferences.settings"]()}
              className="text-sub hover:text-ink data-popup-open:bg-hover absolute top-2 right-2 z-10 size-10 sm:top-4 sm:right-4"
              size="icon"
            />
          }
        >
          <Settings aria-hidden="true" className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-44 max-[360px]:w-40">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger icon={SunMoon}>
              {m["preferences.themeLabel"]()}
            </DropdownMenuSubTrigger>
            <DropdownMenuContent
              align="start"
              className="w-40 max-[360px]:w-32"
              side="left"
            >
              <DropdownMenuRadioGroup value={theme}>
                {(["light", "dark"] as const).map((value) => (
                  <DropdownMenuRadioItem
                    key={value}
                    onClick={() => applyTheme(value)}
                    value={value}
                  >
                    {value === "light"
                      ? m["preferences.themeLight"]()
                      : m["preferences.themeDark"]()}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger icon={Languages}>
              {m["preferences.language"]()}
            </DropdownMenuSubTrigger>
            <DropdownMenuContent
              align="start"
              className="w-40 max-[360px]:w-32"
              side="left"
            >
              <DropdownMenuRadioGroup value={getLocale()}>
                {locales.map((locale) => (
                  <DropdownMenuRadioItem
                    key={locale}
                    lang={locale}
                    onClick={() => setLocale(locale)}
                    value={locale}
                  >
                    {languageNames[locale]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
      <EnrollmentProvider>
        <Outlet />
      </EnrollmentProvider>
    </>
  );
}
