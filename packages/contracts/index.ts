import { z } from "zod";
export const id = z.uuid();
export const space = z.object({ id, name: z.string(), admin: z.boolean() });
export const home = z.object({
  email: z.email(),
  spaces: z.array(space),
  invites: z.array(z.object({ id, name: z.string() })),
});
export const documentRow = z.object({
  id,
  name: z.string(),
  mime: z.string(),
  stage: z.enum(["reading", "indexing", "classifying", "saving"]).nullish(),
  status: z.enum([
    "uploading",
    "queued",
    "running",
    "ready",
    "partial",
    "failed",
  ]),
  created: z.string(),
  preview: z.boolean(),
  reason: z.string().nullable(),
  kind: z.string().nullable(),
  dates: z.array(z.string()),
  tags: z.array(z.string()),
  issuer: z.string().nullable(),
});
export const listing = z.array(documentRow);
export const detail = z.object({
  pages: z.array(z.object({ number: z.number(), normalized: z.string() })),
  result: z
    .object({
      fields: z.array(
        z.object({
          type: z.string(),
          original: z.string(),
          source: z.object({
            page: z.number(),
            offset: z.number(),
            line: z.string(),
          }),
        })
      ),
      generated: z
        .object({
          values: z.object({
            summary: z.string().nullable().optional(),
            title: z.string().nullable().optional(),
          }),
        })
        .nullish(),
      neighbors: z
        .array(z.object({ id, relation: z.string().nullable() }))
        .optional(),
    })
    .nullable(),
});
export type Home = z.infer<typeof home>;
export type Paper = z.infer<typeof documentRow>;
export const retryMode = z.enum(["all", "ocr", "metadata", "embeddings"]);
export const job = z.object({ id, revision: z.number().int().nonnegative() });

export function authFailure(path: string, status: number, body: unknown) {
  if (status === 429) {
    return "tooManyAttempts";
  }
  if (status >= 500) {
    return "serviceUnavailable";
  }
  const parsed = z.object({ code: z.string() }).safeParse(body);
  const code = parsed.success ? parsed.data.code : "";
  if (
    path === "auth/sign-up/email" &&
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "USER_ALREADY_EXISTS"].includes(
      code
    )
  ) {
    return "accountExists";
  }
  if (path === "auth/sign-in/email" && status === 401) {
    return "invalidLogin";
  }
  if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG") {
    return "passwordLength";
  }
  if (code === "INVALID_EMAIL") {
    return "invalidEmail";
  }
  return "failure";
}

// Completed milestones, not an estimate of remaining time.
export const steps = [
  "uploading",
  "queued",
  "reading",
  "indexing",
  "classifying",
  "saving",
] as const;
export function documentProgress(doc: Pick<Paper, "status" | "stage">) {
  const stage =
    doc.status === "running" ? (doc.stage ?? "reading") : doc.status;
  if (stage === "ready" || stage === "failed" || stage === "partial") {
    return null;
  }
  return { stage, completed: steps.indexOf(stage), total: steps.length };
}
