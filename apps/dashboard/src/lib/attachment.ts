import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { storeAttachment } from "./attachment.server";
import { authMiddleware, rateLimitMiddleware } from "./middleware";
import { runtime } from "./runtime.server";
import { checkWorkspace } from "./space.server";

export const attachmentLimit = 10_000_000;

const attachment = z
  .instanceof(FormData)
  .transform((form) => Object.fromEntries(form))
  .pipe(
    z.object({
      spaceId: z.uuid(),
      file: z.file().min(1).max(attachmentLimit),
    })
  );

export const uploadAttachment = createServerFn({ method: "POST" })
  .middleware([authMiddleware, rateLimitMiddleware("uploadAttachment")])
  .validator(attachment)
  .handler(({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const space = yield* checkWorkspace({
          spaceId: data.spaceId,
          userId: context.user.id,
        });

        return yield* storeAttachment(space.id, data.file);
      }).pipe(
        Effect.match({
          onSuccess: (id) => ({ ok: true, value: id }) as const,
          onFailure: (error) =>
            ({
              ok: false,
              reason:
                error._tag === "AuthenticationRateLimited"
                  ? "tooManyAttempts"
                  : "serviceUnavailable",
            }) as const,
        })
      ),
      { signal: getRequest().signal }
    )
  );
