import { m } from "./paraglide/messages.js";
import type { Locale } from "./paraglide/runtime.js";
import { baseLocale } from "./paraglide/runtime.js";

export const pages = [
  "search",
  "dates",
  "scan",
  "upload",
  "spaces",
  "review",
  "privacy",
  "access",
  "encryption",
  "pricing",
] as const;
type Page = (typeof pages)[number];

export function navigation(locale: Locale) {
  const home = locale === baseLocale ? "/" : `/${locale}/`;
  const label = (key: keyof typeof m) => m[key]({}, { locale });
  const local = (page: Page) => ({
    title: label(page),
    href: `${home}${page}/`,
  });
  const repo = "https://github.com/papersearchapp/papersearch";
  const external = (key: keyof typeof m, path: string) => ({
    title: label(key),
    href: repo + path,
  });
  const models = external("models", "/tree/HEAD/packages/ai");
  const hosting = external("hosting", "#hosting");
  const backup = external("backup", "#backup-and-restore");
  const architecture = external("architecture", "#system-architecture");
  const menus = [
    {
      title: label("platform"),
      groups: [
        { title: label("features"), links: [local("search"), local("dates")] },
        { title: label("capture"), links: [local("scan"), local("upload")] },
        { title: label("library"), links: [local("spaces"), local("review")] },
      ],
    },
    {
      title: label("resources"),
      groups: [
        {
          title: label("docs"),
          links: [
            architecture,
            external("pipeline", "#document-lifecycle"),
            models,
          ],
        },
        {
          title: label("guides"),
          links: [
            external("development", "#local-development"),
            hosting,
            backup,
          ],
        },
        {
          title: label("project"),
          links: [external("source", ""), external("issues", "/issues")],
        },
      ],
    },
    {
      title: label("security"),
      groups: [
        {
          title: label("trust"),
          links: [local("privacy"), local("access"), local("encryption")],
        },
        { title: label("operations"), links: [hosting, backup] },
        { title: label("more"), links: [architecture, models] },
      ],
    },
  ];
  return { home, menus, pricing: local("pricing"), name: label("navigation") };
}
