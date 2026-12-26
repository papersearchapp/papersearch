import { listing } from "@papersearch/contracts";
import {
  and,
  Database,
  databaseQuery,
  desc,
  documents,
  eq,
  metadata,
  or,
  sql,
} from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect, Schema } from "effect";
import z from "zod";
import { ApiFailure, AuthenticationRateLimited } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const listDocuments = createServerFn({ method: "GET" })
  .validator(
    z.strictObject({
      spaceId: z.uuid(),
      search: z.string().max(256).optional(),
    })
  )
  .middleware([authMiddleware, rateLimitMiddleware("listDocuments")])
  .handler(({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const space = data.spaceId;
        const { db } = yield* Database;

        const member = yield* databaseQuery(() =>
          db.query.members.findFirst({
            where: { space, person: context.user.id },
            columns: { space: true },
          })
        );

        if (!member) {
          return yield* new ApiFailure({ reason: "failure" });
        }

        const query = data.search?.trim() ?? "";
        const fulltext = sql`websearch_to_tsquery('simple',${query})`;
        const matches = query
          ? or(
              sql`strpos(lower(${documents.name}), lower(${query})) > 0`,
              sql`exists (
                  select 1 from pages
                  where doc = ${documents.id}
                    and to_tsvector('simple', normalized) @@ ${fulltext}
                )`,
              sql`exists (
                  select 1 from tags
                  where doc = ${documents.id} and lower(value) = lower(${query})
                )`
            )
          : undefined;

        const rows = yield* databaseQuery(() =>
          db
            .select({
              id: documents.id,
              name: documents.name,
              mime: documents.mime,
              created: documents.created,
              status: documents.status,
              stage: documents.stage,
              reason: documents.reason,
              preview: documents.preview,
              kind: sql<string | null>`${metadata.result}->>'kind'`,
              issuer: sql<
                string | null
              >`(select value from correspondents where doc=${documents.id})`,
              dates: sql<
                string[]
              >`array(select value from deadlines where doc=${documents.id})`,
              tags: sql<
                string[]
              >`array(select value from tags where doc=${documents.id})`,
            })
            .from(documents)
            .leftJoin(metadata, eq(metadata.doc, documents.id))
            .where(
              and(
                eq(documents.space, space),
                sql`${documents.status} <> 'deleting'`,
                matches
              )
            )
            .orderBy(desc(documents.created))
        );

        return yield* Schema.decodeUnknownEffect(listing)(
          rows.map((row) => ({ ...row, created: row.created.toISOString() }))
        );
      }).pipe(
        Effect.match({
          onSuccess: (value) => ({ ok: true, value }) as const,
          onFailure: (error) => {
            if (error instanceof ApiFailure) {
              return { ok: false, reason: error.reason } as const;
            }

            if (error instanceof AuthenticationRateLimited) {
              return { ok: false, reason: "tooManyAttempts" } as const;
            }

            return { ok: false, reason: "serviceUnavailable" } as const;
          },
        })
      ),
      { signal: getRequest().signal }
    )
  );
