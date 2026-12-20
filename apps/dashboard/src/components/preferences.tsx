import { Button } from "@papersearch/ui";
import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { setLocale } from "@/lib/locale";
import { m } from "../paraglide/messages";
import { getLocale, isLocale, locales } from "../paraglide/runtime";

export function Preferences({ login = false }: { login?: boolean }) {
  const dark = useTheme() === "dark";

  useEffect(() => {
    document.documentElement.lang = getLocale();
  }, []);

  return (
    <div
      className={
        login
          ? "fixed top-[13px] right-[17px] z-3 flex items-center gap-0.5 max-[995px]:absolute max-[995px]:top-[85px]"
          : "flex items-center"
      }
    >
      <select
        aria-label={m["preferences.language"]()}
        className="cursor-pointer rounded bg-transparent px-1 py-1 text-xs focus-visible:outline-orange-500"
        onChange={(event) => {
          const locale = event.currentTarget.value;
          if (isLocale(locale)) {
            setLocale(locale);
          }
        }}
        value={getLocale()}
      >
        {locales.map((locale) => (
          <option key={locale} lang={locale} value={locale}>
            {locale.toUpperCase()}
          </option>
        ))}
      </select>
      <Button
        aria-label={m["preferences.theme"]()}
        onClick={() => {
          const theme = dark ? "light" : "dark";
          applyTheme(theme);
        }}
        size="icon"
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </div>
  );
}

function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

export function useTheme() {
  return useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.dataset.theme,
    () => undefined
  );
}

export function applyTheme(theme: "dark" | "light") {
  window.dispatchEvent(
    new CustomEvent("papersearch:set-theme", { detail: theme })
  );
}
