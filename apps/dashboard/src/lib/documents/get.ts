import { Database, databaseQuery } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { authMiddleware } from "@/lib/middleware";
import { runtime } from "@/lib/runtime.server";

export const getDocument = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.uuid())
  .handler(({ data, context: { user } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { db } = yield* Database;

        return yield* databaseQuery(() =>
          db.query.document.findFirst({
            columns: {
              spaceId: true,
              title: true,
              text: true,
              rawFileUrl: true,
            },
            where: { id: data, space: { members: { userId: user.id } } },
          })
        );
      }),
      { signal: getRequest().signal }
    )
  );
