import { localeCookieDomain } from "@papersearch/ui/locale-cookie";
import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import type { ApiResult } from "@/lib/result";
import type { Locale } from "../paraglide/runtime";
import { cookieMaxAge, cookieName, locales } from "../paraglide/runtime";
import { unwrap } from "./result";

const saveLocale = createServerFn({ method: "POST" })
  .validator(z.enum(locales))
  .handler(({ data }): ApiResult<true> => {
    const url = getRequestUrl();
    setCookie(cookieName, data, {
      domain: localeCookieDomain(url.hostname),
      httpOnly: true,
      maxAge: cookieMaxAge,
      path: "/",
      sameSite: "lax",
      secure: url.protocol === "https:",
    });

    return { ok: true, value: true };
  });

export async function setLocale(data: Locale) {
  await saveLocale({ data }).then(unwrap);
  window.location.reload();
}
