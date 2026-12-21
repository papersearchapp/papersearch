import { verifyUserMfaCode } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect, Schema } from "effect";
import { runtime } from "../../runtime.server";

import { forwardCookies } from "./cookies.server";
export const verifyMfa = createServerFn({ method: "POST" })
  .validator(
    Schema.toStandardSchemaV1(
      Schema.Struct({
        code: Schema.String.check(Schema.isBetweenLength(1, 64)),
        method: Schema.Literals(["totp", "backup"]),
      })
    )
  )
  .handler(({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    return runtime.runPromise(
      verifyUserMfaCode({ ...data, headers: request.headers }).pipe(
        Effect.match({
          onFailure: () => false,
          onSuccess: ({ headers }) => {
            forwardCookies(headers);
            return true;
          },
        })
      ),
      { signal: request.signal }
    );
  });
