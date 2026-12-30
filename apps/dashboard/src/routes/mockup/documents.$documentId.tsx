import { createFileRoute } from "@tanstack/react-router";
import { mockPage } from "@/components/workspace/sidebar/use-documents";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/mockup/documents/$documentId")({
  component: DocumentPreview,
});

function DocumentPreview() {
  const { documentId } = Route.useParams();
  const { space, previewEntries } = useWorkspace();
  const index = Number(documentId.slice(space.id.length + 1));
  const generated =
    space.documents && Number.isInteger(index) && index >= 0
      ? mockPage(space, "", space.documents, index).items[0]
      : undefined;
  const entry =
    previewEntries?.find(([id]) => id === documentId) ??
    space.documents?.find(([id]) => id === documentId) ??
    (generated?.[0] === documentId ? generated : undefined);

  return (
    <article className="mx-auto grid max-w-3xl gap-1 px-6 py-16">
      <p className="text-sub text-sm">{space.name}</p>
      <h1 className="text-2xl font-semibold tracking-tight">
        {entry?.[1] ?? m["sidebar.notFound"]()}
      </h1>
      {entry && (
        <p className="text-sub text-sm">
          {m["sidebar.added"]()} {entry[2]}
        </p>
      )}
    </article>
  );
}
