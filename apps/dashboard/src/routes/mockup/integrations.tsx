import { createFileRoute } from "@tanstack/react-router";
import { IntegrationsPage } from "@/routes/_space/integrations";

export const Route = createFileRoute("/mockup/integrations")({
  component: IntegrationsPage,
});
