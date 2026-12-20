import { localeCookieDomain } from "@papersearch/ui/locale-cookie";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { cookieName, isLocale, overwriteGetLocale } from "./paraglide/runtime";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  if (typeof document !== "undefined") {
    // The shared cookie is HttpOnly. Hydrate with the server-rendered locale.
    const language = document.documentElement.lang;
    if (isLocale(language)) {
      overwriteGetLocale(() => language);
    }

    // Retire the old JavaScript-readable dashboard cookie.
    if (
      localeCookieDomain(location.hostname) &&
      document.cookie
        .split("; ")
        .some((entry) => entry.startsWith(`${cookieName}=`))
    ) {
      // biome-ignore lint/suspicious/noDocumentCookie: Remove the legacy host cookie before the next navigation, including on HTTP.
      document.cookie = `${cookieName}=; Path=/; Max-Age=0`;
    }
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { gcTime: 0 },
      mutations: { gcTime: 0, networkMode: "always" },
    },
  });
  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
  });
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
