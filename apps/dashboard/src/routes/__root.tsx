import { siteThemeScript } from "@pilot/ui/site-theme";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { initializeSidebarWidth } from "../components/workspace/sidebar/width";
import { getLocale } from "../paraglide/runtime";
import "../style.css";

const initializeTheme = siteThemeScript();

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Pilot" },
      ],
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
        <script>{initializeSidebarWidth}</script>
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
