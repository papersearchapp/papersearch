import { modes } from "@papersearch/contracts/shared";
import { z } from "zod";

export const searchInput = z.strictObject({
  spaceId: z.uuid(),
  search: z.string().max(200),
});

export const documentId = z.strictObject({ spaceId: z.uuid(), id: z.uuid() });

export const retryInput = documentId.extend({ mode: z.enum(modes) });

export const uploadInput = z
  .instanceof(FormData)
  .transform((form) => ({
    spaceId: form.get("spaceId"),
    file: form.get("file"),
  }))
  .pipe(z.object({ spaceId: z.uuid(), file: z.file() }));
