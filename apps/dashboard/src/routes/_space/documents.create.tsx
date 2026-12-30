import { Button, Input } from "@pilot/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { z } from "zod";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { createDocument } from "@/lib/documents/create";
import { documentFields } from "@/lib/documents/fields";
import { message, unwrap } from "@/lib/result";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_space/documents/create")({
  component: CreateDocumentPage,
});

export function CreateDocumentPage() {
  const { space, onPreview } = useWorkspace();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [invalid, setInvalid] = useState(false);

  const save = useMutation({
    mutationFn: async (data: z.infer<typeof documentFields>) => {
      if (onPreview) {
        onPreview([
          crypto.randomUUID(),
          data.title,
          new Date().toISOString().slice(0, 10),
        ]);

        return navigate({ to: "/mockup", replace: true });
      }

      unwrap(await createDocument({ data: { ...data, spaceId: space.id } }));
      await client.invalidateQueries({ queryKey: ["documents", space.id] });

      await navigate({ to: "/", replace: true });
    },
  });

  return (
    <section className="mx-auto grid max-w-xl gap-6 px-6 py-16">
      <header className="grid gap-1">
        <p className="text-sub text-sm">{space.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {m["sidebar.createDocument"]()}
        </h1>
      </header>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();

          const result = documentFields.safeParse(
            Object.fromEntries(new FormData(event.currentTarget))
          );
          setInvalid(!result.success);

          if (result.success && !save.isPending) {
            save.mutate(result.data);
          }
        }}
      >
        <label className="grid gap-1">
          {m["sidebar.documentTitle"]()}
          <Input name="title" required />
        </label>
        <label className="grid gap-1">
          {m["sidebar.documentUrl"]()}
          <Input name="rawFileUrl" required type="url" />
        </label>
        {(invalid || save.isError) && (
          <p role="alert">
            {invalid ? m["sidebar.invalidDocument"]() : message(save.error)}
          </p>
        )}
        <Button disabled={save.isPending} type="submit" variant="accent">
          {m["sidebar.createDocument"]()}
        </Button>
      </form>
    </section>
  );
}
