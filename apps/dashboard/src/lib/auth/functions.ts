import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { reset, signedOut } from "../responses.server";
import { callApi } from "../runtime.server";

const email = z.email().max(254);
const password = z.string().min(12).max(128);
export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator(z.strictObject({ email }))
  .handler(({ data }) =>
    callApi("auth/request-password-reset", reset, {
      email: data.email,
      redirectTo: `${getRequest().headers.get("origin")}/auth/recovery`,
    })
  );

export const resetPassword = createServerFn({ method: "POST" })
  .validator(
    z.strictObject({ token: z.string().min(1), newPassword: password })
  )
  .handler(({ data }) => callApi("auth/reset-password", reset, data));

export const signOut = createServerFn({ method: "POST" })
  .validator(z.undefined())
  .handler(() => callApi("auth/sign-out", signedOut, {}));
