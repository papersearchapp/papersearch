import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_space/integrations")({
  component: IntegrationsPage,
});

export function IntegrationsPage() {
  const { space } = useWorkspace();

  return (
    <section className="mx-auto grid max-w-xl gap-6 px-6 py-16">
      <header className="grid gap-1">
        <p className="text-sub text-sm">{space.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {m["sidebar.integrations"]()}
        </h1>
      </header>
      <p className="text-sub">{m["sidebar.integrationsHint"]()}</p>
    </section>
  );
}
