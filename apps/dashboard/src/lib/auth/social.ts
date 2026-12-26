import { Identity } from "@papersearch/auth";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import type { ApiResult } from "@/lib/result";
import { runtime } from "../runtime.server";

export const socialLoginEnabled = createServerFn({ method: "GET" }).handler(
  (): Promise<ApiResult<boolean>> =>
    runtime.runPromise(
      Effect.map(
        Identity,
        (identity) => ({ ok: true, value: identity.googleEnabled }) as const
      )
    )
);
