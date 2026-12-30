import { z } from "zod";

export const documentFields = z.object({
  title: z.string().trim().min(1),
  rawFileUrl: z.httpUrl(),
  text: z.string().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

export const documentChanges = documentFields
  .partial()
  .refine((changes) =>
    Object.values(changes).some((value) => value !== undefined)
  );
