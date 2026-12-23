// All sites run this in the head before the first paint. Blume also reads
// its own localStorage key on every client-side navigation.
export function siteThemeScript(
  options?: { site: "docs"; home: string } | { site: "dashboard" }
) {
  const home = options?.site === "docs" ? new URL(options.home).hostname : null;

  return String.raw`(() => {
    const home = ${JSON.stringify(home)};
    const isDocs = ${options?.site === "docs"};
    const root = document.documentElement;
    const system = matchMedia("(prefers-color-scheme: dark)");
    const toggle = isDocs ? "[data-blume-theme-toggle]" : "[data-theme-toggle]";

    function sync() {
      let theme;
      try {
        theme = document.cookie.match(/(?:^|;\s*)papersearch-theme=(light|dark)(?:;|$)/)?.[1];
      } catch {
        // Storage can be blocked.
      }
      root.dataset.theme = theme ?? (system.matches ? "dark" : "light");
      if (isDocs) {
        try {
          if (theme) localStorage.setItem("blume-theme", theme);
          else localStorage.removeItem("blume-theme");
        } catch {
          // The theme is already applied to the page.
        }
      }
    }

    sync();
    if (isDocs) document.addEventListener("astro:after-swap", sync);
    system.addEventListener("change", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sync();
    });

    function save() {
      const domain = home && location.hostname.endsWith("." + home)
        ? home : location.hostname;
      const scope = ${options?.site === "dashboard"} ? "" : "; Domain=" + domain;
      const secure = location.protocol === "https:" ? "; Secure" : "";
      try {
        document.cookie = "papersearch-theme=" + root.dataset.theme +
          scope + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;
      } catch {
        // A blocked cookie only prevents persistence.
      }
    }

    if (${options?.site === "dashboard"}) {
      window.addEventListener("papersearch:set-theme", ({ detail }) => {
        if (detail !== "dark" && detail !== "light") return;
        root.dataset.theme = detail;
        save();
      });
      return;
    }

    // Blume updates data-theme on document, before the click reaches window.
    window.addEventListener("click", (event) => {
      if (!event.target.closest?.(toggle)) return;
      if (!isDocs) {
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      }
      save();
    });
  })();`;
}
