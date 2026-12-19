import { m } from "../paraglide/messages.js";
import type { Locale } from "../paraglide/runtime.js";
import { repository } from "./github";

export const pendingPages = ["imprint", "brand", "trust"] as const;

export const featurePages = [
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
export const pages = [...pendingPages, ...featurePages] as const;
export type FeaturePage = (typeof featurePages)[number];
export type Page = (typeof pages)[number];

export function isFeaturePage(page: Page): page is FeaturePage {
  return featurePages.some((slug) => slug === page);
}

export const docsRoot = (
  import.meta.env.PUBLIC_DOCS_URL ??
  (import.meta.env.DEV
    ? "https://docs.papersearch.localhost"
    : "https://docs.papersearch.app")
).replace(/\/+$/u, "");

export function navigation(locale: Locale) {
  const home = "/";
  const label = (key: keyof typeof m) => m[key]({}, { locale });
  const local = (page: Page) => ({
    title: label(page),
    href: `${home}${page}/`,
  });
  const guide = (key: keyof typeof m, path: string) => ({
    title: label(key),
    href: docsRoot + path,
  });
  const models = guide("models", "/models/");
  const hosting = guide("hosting", "/hosting/");
  const backup = guide("backup", "/backup/");
  const architecture = guide("architecture", "/architecture/");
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
          title: "Papersearch",
          links: [
            guide("docs", "/"),
            architecture,
            guide("pipeline", "/pipeline/"),
            models,
          ],
        },
        {
          title: label("guides"),
          links: [guide("development", "/setup/"), hosting, backup],
        },
        {
          title: label("project"),
          links: [
            { title: "GitHub ↗", href: repository },
            { title: `${label("issues")} ↗`, href: `${repository}/issues` },
          ],
        },
      ],
    },
    {
      title: label("security"),
      groups: [
        {
          title: label("trust_group"),
          links: [local("privacy"), local("access"), local("encryption")],
        },
        { title: label("operations"), links: [hosting, backup] },
        { title: label("more"), links: [architecture, models] },
      ],
    },
  ];
  return {
    home,
    hosting,
    menus,
    legal: [local("privacy"), ...pendingPages.map(local)],
    pricing: local("pricing"),
    name: label("navigation"),
  };
}
