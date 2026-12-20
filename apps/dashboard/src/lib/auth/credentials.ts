import { z } from "zod";

export const credentials = z.object({
  email: z.string().trim().pipe(z.email().max(254)),
  password: z.string().min(12).max(128),
});

export const registration = credentials.extend({
  name: z.string().trim().min(1).max(128),
});
