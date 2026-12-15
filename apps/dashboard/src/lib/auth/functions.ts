import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { authenticated, reset, signedOut } from "../responses.server";
import { callApi } from "../runtime.server";

const email = z.email().max(254);
const password = z.string().min(12).max(128);
const credentials = z.strictObject({ email, password });

export const signIn = createServerFn({ method: "POST" })
  .validator(credentials)
  .handler(({ data }) => callApi("auth/sign-in/email", authenticated, data));

export const signUp = createServerFn({ method: "POST" })
  .validator(credentials)
  .handler(({ data }) =>
    callApi("auth/sign-up/email", authenticated, {
      ...data,
      name: data.email.split("@")[0],
    })
  );

export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator(z.strictObject({ email }))
  .handler(({ data }) =>
    callApi("auth/request-password-reset", reset, {
      email: data.email,
      redirectTo: `${getRequest().headers.get("origin")}/`,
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
