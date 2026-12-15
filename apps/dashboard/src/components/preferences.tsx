import { Button } from "@papersearch/ui";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { m } from "../paraglide/messages";
import { getLocale, setLocale } from "../paraglide/runtime";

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
      <Button
        onClick={() => setLocale(getLocale() === "de" ? "en" : "de")}
        size="compact"
      >
        {getLocale() === "de" ? "EN" : "DE"}
      </Button>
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
