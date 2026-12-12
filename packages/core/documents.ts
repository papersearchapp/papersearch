import { digest, identify } from "@papersearch/ai";
import { id, retryMode } from "@papersearch/contracts";
import {
  and,
  desc,
  documents,
  eq,
  inArray,
  metadata,
  pages,
  sql,
} from "@papersearch/db";
import { enqueue } from "@papersearch/queue";
import { pathFor } from "@papersearch/storage";
import type { Services } from "./runtime";
import { Problem, runtime } from "./runtime";
import type { Access } from "./workspaces";

export async function upload(
  { db, store }: Services,
  { space }: Access,
  file: FormDataEntryValue | null,
  limit: number
) {
  if (!(file instanceof File)) {
    throw new Problem(400, "invalid");
  }
  if (file.size > limit) {
    throw new Problem(413, "size");
  }
  const body = Buffer.from(await file.arrayBuffer());
  const mime = identify(body);
  if (!mime) {
    throw new Problem(415, "format");
  }
  const [row] = await db
    .insert(documents)
    .values({
      space,
      name: file.name.slice(0, 200).replaceAll("\0", ""),
      mime,
      hash: digest(body),
    })
    .onConflictDoNothing()
    .returning();
  if (!row) {
    throw new Problem(409, "duplicate");
  }
  await runtime.runPromise(store.put(pathFor(row), body));
  const [queued] = await db
    .update(documents)
    .set({ status: "queued" })
    .where(
      and(
        eq(documents.id, row.id),
        eq(documents.space, space),
        eq(documents.status, "uploading")
      )
    )
    .returning();
  if (!queued) {
    throw new Problem(503, "unavailable");
  }
  await runtime.runPromise(enqueue(queued)).catch(() => undefined);
  return Response.json({ id: row.id }, { status: 202 });
}
export async function list({ db }: Services, { space }: Access, term: string) {
  const query = term.trim().slice(0, 200);
  const fulltext = sql`websearch_to_tsquery('simple',${query})`;
  return Response.json(
    await db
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
          query
            ? sql`(strpos(lower(${documents.name}),lower(${query}))>0 or exists(select 1 from pages where doc=${documents.id} and to_tsvector('simple',normalized) @@ ${fulltext}) or exists(select 1 from tags where doc=${documents.id} and lower(value)=lower(${query})))`
            : undefined
        )
      )
      .orderBy(desc(documents.created))
  );
}
export async function read(
  { db, store }: Services,
  { space }: Access,
  key: string,
  action: string,
  mode?: string
) {
  const match = and(
    eq(documents.space, space),
    eq(documents.id, id.parse(key))
  );
  const [row] = await db.select().from(documents).where(match);
  if (!row) {
    throw new Problem(404, "missing");
  }
  if (action === "retry") {
    const [updated] = await db
      .update(documents)
      .set({
        revision: sql`${documents.revision}+1`,
        status: "queued",
        stage: null,
        reason: null,
        mode: retryMode.parse(mode ?? "all"),
        touched: new Date(),
      })
      .where(
        and(match, inArray(documents.status, ["failed", "partial", "ready"]))
      )
      .returning();
    if (!updated) {
      throw new Problem(409, "busy");
    }
    await runtime.runPromise(enqueue(updated)).catch(() => undefined);
    return Response.json({ id: row.id });
  }
  if (action === "detail") {
    const text = await db
      .select({ number: pages.number, normalized: pages.normalized })
      .from(pages)
      .where(eq(pages.doc, row.id))
      .orderBy(pages.number);
    const [meta] = await db
      .select()
      .from(metadata)
      .where(eq(metadata.doc, row.id));
    return Response.json({ pages: text, result: meta?.result ?? null });
  }
  const thumb = action === "thumbnail";
  if (thumb && !row.preview) {
    throw new Problem(404, "missing");
  }
  const bytes = await runtime.runPromise(
    store.get(pathFor(row, thumb ? "thumbnail" : "original"))
  );
  return new Response(bytes, {
    headers: {
      "Content-Type": thumb ? "image/jpeg" : row.mime,
      "Content-Disposition": thumb
        ? "inline"
        : `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
