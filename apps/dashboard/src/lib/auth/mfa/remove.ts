import { disableUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect, Schema } from "effect";
import { runtime } from "../../runtime.server";

import { forwardCookies } from "./cookies.server";
export const removeMfa = createServerFn({ method: "POST" })
  .validator(
    Schema.toStandardSchemaV1(
      Schema.Struct({
        password: Schema.optional(
          Schema.String.check(Schema.isBetweenLength(1, 128))
        ),
      })
    )
  )
  .handler(({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    return runtime.runPromise(
      disableUserMfa({ ...data, headers: request.headers }).pipe(
        Effect.match({
          onFailure: () => null,
          onSuccess: ({ headers, status }) => {
            forwardCookies(headers);
            return { status };
          },
        })
      ),
      { signal: request.signal }
    );
  });
