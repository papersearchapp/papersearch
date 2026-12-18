import { Button } from "@papersearch/ui";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { m } from "../paraglide/messages";
import { getLocale, isLocale, locales, setLocale } from "../paraglide/runtime";

export function Preferences({ login = false }: { login?: boolean }) {
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark"
  );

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
        aria-label={m.language()}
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
        aria-label={m.theme()}
        onClick={() => {
          const theme = dark ? "light" : "dark";
          document.documentElement.dataset.theme = theme;
          setDark(!dark);
          try {
            localStorage.setItem("theme", theme);
          } catch {
            // Keep the selection for this page when storage is disabled.
          }
        }}
        size="icon"
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </div>
  );
}
