import { Database, databaseQuery } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import z from "zod";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const listMembers = createServerFn({ method: "GET" })
  .validator(
    z.object({
      spaceId: z.uuid(),
    })
  )
  .middleware([authMiddleware, rateLimitMiddleware("listMembers")])
  .handler(async ({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;
        const { db } = yield* Database;

        const members = yield* databaseQuery(() =>
          db.query.members.findMany({
            where: { space: data.spaceId },
          })
        );

        return members;
      })
    )
  );
