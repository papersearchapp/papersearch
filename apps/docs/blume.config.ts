import { siteThemeScript } from "@papersearch/ui/site-theme";
import { defineConfig } from "blume";

const site = process.env.PUBLIC_DOCS_URL ?? "https://docs.papersearch.app";
const repository = "https://github.com/papersearchapp/papersearch";

export default defineConfig({
  title: "Papersearch",
  description:
    "Papersearch is a self-hosted document library for scanning, searching and reviewing files with local OCR and workspace access controls.",
  deployment: { site },
  integrations: [
    {
      name: "papersearch-theme",
      hooks: {
        "astro:config:setup"({ addWatchFile, command, injectScript }) {
          // Blume watches this config, but the injected script lives in the UI package.
          addWatchFile(
            new URL(import.meta.resolve("@papersearch/ui/site-theme"))
          );
          const home =
            process.env.PUBLIC_WWW_URL ??
            (command === "dev"
              ? "https://papersearch.localhost"
              : "https://papersearch.app");
          injectScript("head-inline", siteThemeScript({ site: "docs", home }));
        },
      },
    },
  ],
  github: { owner: "papersearchapp", repo: "papersearch", dir: "apps/docs" },
  seo: {
    og: { logo: "/logo.svg" },
    organization: {
      name: "Papersearch",
      url: process.env.PUBLIC_WWW_URL ?? "https://papersearch.app",
      logo: "/logo.svg",
      sameAs: ["https://github.com/papersearchapp"],
    },
    software: {
      softwareRequirements: "Docker Compose v2",
      installUrl: new URL("/hosting", site).href,
      sameAs: [repository],
    },
  },
  agents: {
    llmsTxt: {
      details:
        "Use these guides to self-host Papersearch with Docker Compose, scan and search documents, or configure local OCR and AI models. Start with /setup.md for development and /hosting.md for production. The JSON API describes public documentation only. Never send private documents, credentials or encryption keys to a documentation service.",
    },
    catalog: {
      queries: {
        "skill:papersearch": [
          "How do I self-host Papersearch with Docker Compose?",
          "How do I search scanned PDFs with local OCR?",
          "How do I back up and restore Papersearch?",
          "How do I enable local E5 and Qwen models in Papersearch?",
        ],
      },
    },
  },
  navigation: {
    sidebar: {
      display: "flat",
      items: [
        {
          label: "Using Papersearch",
          items: ["/", "/capture", "/search", "/mfa"],
        },
        { label: "Self-hosting", items: ["/setup", "/hosting", "/backup"] },
        {
          label: "How it works",
          items: ["/architecture", "/pipeline", "/models"],
        },
        { label: "Contributing", items: ["/project"] },
      ],
    },
  },
  theme: { accent: "orange", mode: "system" },
});
