import { createFileRoute } from "@tanstack/react-router";
import { CreateDocumentPage } from "@/routes/_space/documents.create";

export const Route = createFileRoute("/mockup/documents/create")({
  component: CreateDocumentPage,
});
