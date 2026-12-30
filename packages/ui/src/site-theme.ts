// Apply the dashboard theme before the first paint.
export function siteThemeScript() {
  return String.raw`(() => {
    const root = document.documentElement;
    const system = matchMedia("(prefers-color-scheme: dark)");

    function sync() {
      let theme;
      try {
        theme = document.cookie.match(/(?:^|;\s*)pilot-theme=(light|dark)(?:;|$)/)?.[1];
      } catch {
        // Storage can be blocked.
      }
      root.dataset.theme = theme ?? (system.matches ? "dark" : "light");
    }

    sync();
    system.addEventListener("change", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sync();
    });

    window.addEventListener("pilot:set-theme", ({ detail }) => {
      if (detail !== "dark" && detail !== "light") return;

      root.dataset.theme = detail;
      const secure = location.protocol === "https:" ? "; Secure" : "";

      try {
        document.cookie = "pilot-theme=" + detail +
          "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;
      } catch {
        // A blocked cookie only prevents persistence.
      }
    });
  })();`;
}
