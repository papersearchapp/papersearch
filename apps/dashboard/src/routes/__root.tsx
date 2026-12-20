import { siteThemeScript } from "@papersearch/ui/site-theme";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { home } from "../lib/home";
import { getLocale } from "../paraglide/runtime";
import "../style.css";

// Run before the first paint, even while the workspace bundle is loading.
const initializeTheme = siteThemeScript({ site: "dashboard", home });

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "papersearch" },
      ],
      links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    }),
    shellComponent: Root,
  }
);

function Root({ children }: { children: ReactNode }) {
  const { queryClient } = Route.useRouteContext();

  return (
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <script>{initializeTheme}</script>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
