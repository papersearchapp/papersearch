import { Button } from "@pilot/ui";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { SettingsDialog } from "@/components/settings/dialog";
import { useSettings } from "@/components/settings/navigation";
import { Sidebar, WorkspaceLayout } from "@/components/workspace/sidebar";
import type { DocumentEntry } from "@/components/workspace/sidebar/documents-list";
import { Workspace } from "@/components/workspace/workspace-context";
import { m } from "@/paraglide/messages";

const spaces = [
  {
    id: "pilot",
    name: "Pilot Engineering",
    documents: [
      ["architecture", "Systemarchitektur und Infrastruktur", "2026-12-22"],
      ["invoice", "Serverrechnung Dezember", "2026-12-21"],
      ["contract", "Rahmenvertrag für Softwareentwicklung", "2026-12-19"],
      ["meeting", "Protokoll der Teamrunde", "2026-12-18"],
      ["roadmap", "Produktplanung 2027", "2026-12-17"],
      ["privacy", "Datenschutz und Auftragsverarbeitung", "2026-12-16"],
      ["mobile", "Mobile App – Design Review", "2026-12-15"],
      ["budget", "Budget für das erste Quartal", "2026-12-14"],
      ["handover", "Übergabe Hosting und Domains", "2026-12-11"],
      ["offer", "Angebot Studio Nord", "2026-12-10"],
      ["brand", "Pilot Brand Guidelines", "2026-12-09"],
      ["research", "Auswertung der Kundeninterviews", "2026-12-08"],
      ["onboarding", "Onboarding für neue Mitarbeiter", "2026-12-07"],
      ["licenses", "Lizenzen und Abonnements", "2026-12-04"],
      ["office", "Mietvertrag Büro Hamburg", "2026-12-03"],
      ["retrospective", "Retrospektive November", "2026-12-02"],
      ["analytics", "Monatsbericht November", "2026-12-01"],
      ["backup", "Notfallplan und Datensicherung", "2026-11-30"],
      ["receipts", "Reisekosten Berlin", "2026-11-26"],
      ["workshop", "Workshop zur Dokumentensuche", "2026-11-23"],
    ],
  },
  {
    id: "personal",
    name: "Privat",
    documents: [
      ["insurance", "Versicherungsbescheinigung 2027", "2026-12-20"],
      ["ticket", "Bahnticket Hamburg – Berlin", "2026-12-18"],
      ["energy", "Jahresabrechnung Strom", "2026-12-10"],
      ["rent", "Mietvertrag", "2026-11-20"],
    ],
  },
] as const;

export const Route = createFileRoute("/mockup")({
  validateSearch: (
    search
  ): { settings?: unknown; detail?: unknown; id?: unknown } => search,
  component: SidebarPreview,
});

function SidebarPreview() {
  const [selectedId, setSelectedId] = useState<string>();
  const space = spaces.find((item) => item.id === selectedId) ?? spaces[0];
  const [chat, setChat] = useState(0);
  const [entries, setEntries] = useState<Record<string, DocumentEntry[]>>({});

  const settings = useSettings();
  const [signedIn, setSignedIn] = useState(true);

  return (
    <WorkspaceLayout
      sidebar={
        signedIn ? (
          <Sidebar
            account={{
              name: "Henri",
              email: "henri@example.com",
              credits: 750,
              allowance: 1000,
            }}
            onChat={() => setChat((value) => value + 1)}
            onLogout={() => setSignedIn(false)}
            onSettings={() => settings.openSettings()}
            onSpaceChange={setSelectedId}
            previewEntries={entries[space.id]}
            space={space}
            spaces={spaces}
          />
        ) : (
          <Button className="m-3" onClick={() => setSignedIn(true)}>
            {m["auth.signin"]()}
          </Button>
        )
      }
    >
      <Workspace.Provider
        value={{
          accountId: "preview",
          space,
          previewEntries: entries[space.id],
          onPreview: (entry) =>
            setEntries((current) => ({
              ...current,
              [space.id]: [entry, ...(current[space.id] ?? [])],
            })),
        }}
      >
        <Outlet key={`${space.id}/${chat}`} />
      </Workspace.Provider>
      <SettingsDialog navigation={settings} />
    </WorkspaceLayout>
  );
}
