import { createFileRoute, notFound } from "@tanstack/react-router";
import { z } from "zod";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { getDocument } from "@/lib/documents/get";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_space/documents/$documentId")({
  loader: async ({ params, abortController }) => {
    if (!z.uuid().safeParse(params.documentId).success) {
      throw notFound();
    }

    const document = await getDocument({
      data: params.documentId,
      signal: abortController.signal,
    });

    if (!document) {
      throw notFound();
    }

    return document;
  },
  notFoundComponent: () => <p className="p-6">{m["sidebar.notFound"]()}</p>,
  errorComponent: () => (
    <p className="p-6" role="alert">
      {m["errors.serviceUnavailable"]()}
    </p>
  ),
  component: DocumentPage,
});

function DocumentPage() {
  const { space } = useWorkspace();
  const document = Route.useLoaderData();

  return (
    <article className="mx-auto grid max-w-3xl gap-6 px-6 py-16 wrap-anywhere">
      <header className="grid gap-1">
        <p className="text-sub text-sm">{space.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {document.title}
        </h1>
        {z.httpUrl().safeParse(document.rawFileUrl).success && (
          <a
            className="text-sub w-fit text-sm underline"
            href={document.rawFileUrl}
            rel="noreferrer"
            target="_blank"
          >
            {document.rawFileUrl}
          </a>
        )}
      </header>
      <p className="whitespace-pre-wrap">{document.text}</p>
    </article>
  );
}
