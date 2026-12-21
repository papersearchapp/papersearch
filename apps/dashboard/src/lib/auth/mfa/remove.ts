import { disableUserMfa } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { runtime } from "../../runtime.server";
import { forwardCookies } from "./cookies.server";

export const removeMfa = createServerFn({ method: "POST" })
  .validator(
    z.object({
      password: z.string().min(1).optional(),
    })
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
