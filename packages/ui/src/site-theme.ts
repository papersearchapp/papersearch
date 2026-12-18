// Both sites run this in the head before the first paint. Blume also reads
// its own localStorage key on every client-side navigation.
export function siteThemeScript(docsHome?: string) {
  const home = docsHome ? new URL(docsHome).hostname : null;
  return String.raw`(() => {
    const docsHome = ${JSON.stringify(home)};
    const root = document.documentElement;
    const system = matchMedia("(prefers-color-scheme: dark)");
    const toggle = docsHome ? "[data-blume-theme-toggle]" : "[data-theme-toggle]";

    function sync() {
      let theme;
      try {
        theme = document.cookie.match(/(?:^|;\s*)papersearch-theme=(light|dark)(?:;|$)/)?.[1];
      } catch {
        // Storage can be blocked.
      }
      root.dataset.theme = theme ?? (system.matches ? "dark" : "light");
      if (docsHome) {
        try {
          if (theme) localStorage.setItem("blume-theme", theme);
          else localStorage.removeItem("blume-theme");
        } catch {
          // The theme is already applied to the page.
        }
      }
    }

    sync();
    if (docsHome) document.addEventListener("astro:after-swap", sync);
    system.addEventListener("change", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sync();
    });

    // Blume updates data-theme on document, before the click reaches window.
    window.addEventListener("click", (event) => {
      if (!event.target.closest?.(toggle)) return;
      if (!docsHome) {
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      }
      const domain = docsHome && location.hostname.endsWith("." + docsHome)
        ? docsHome : location.hostname;
      const secure = location.protocol === "https:" ? "; Secure" : "";
      try {
        document.cookie = "papersearch-theme=" + root.dataset.theme +
          "; Domain=" + domain + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;
      } catch {
        // A blocked cookie only prevents persistence.
      }
    });
  })();`;
}
