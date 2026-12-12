import { z } from "zod";

const positive = z.coerce.number().int().positive();
export const connection = z.object({
  DATABASE_URL: z.url().regex(/^postgres(?:ql)?:/u),
  REDIS_URL: z.url().regex(/^rediss?:/u),
  S3_ENDPOINT: z.url(),
  S3_ACCESS_KEY: z.string().min(3),
  S3_SECRET_KEY: z.string().min(16),
  S3_BUCKET: z.string().min(3).default("papersearch"),
  FILE_KEY: z.string().regex(/^[0-9a-f]{64}$/u),
  MAX_BYTES: positive.max(100_000_000).default(25_000_000),
  ATTEMPTS: positive.max(10).default(3),
});
export const web = z
  .object({
    PUBLIC_URL: z
      .url()
      .refine(
        (s) =>
          new URL(s).origin === s &&
          (s.startsWith("https://") ||
            ["localhost", "127.0.0.1"].includes(new URL(s).hostname))
      ),
    AUTH_SECRET: z.string().min(32),
    SMTP_URL: z.union([z.literal(""), z.url().regex(/^smtps?:/u)]).optional(),
    MAIL_FROM: z.union([z.literal(""), z.email()]).optional(),
  })
  .refine(
    (v) => !v.SMTP_URL || !!v.MAIL_FROM,
    "MAIL_FROM required when SMTP_URL is configured"
  );
export const processing = z.object({
  LOCAL_LLM: z.enum(["0", "1"]).default("0"),
  PROFILE: z.enum(["lite", "standard", "performance"]).default("standard"),
  CONCURRENCY: positive.max(8).default(1),
  TIMEOUT_SECONDS: positive.default(600),
  MAX_PAGES: positive.default(80),
  MAX_PIXELS: positive.default(20_000_000),
  TEMP_MB: positive.default(240),
  OCR_LANG: z
    .string()
    .regex(/^[a-z+_]+$/u)
    .default("deu+eng"),
  MODELS: z.string().default("/models"),
  MODEL_REVISION: z.string().default("1"),
});
