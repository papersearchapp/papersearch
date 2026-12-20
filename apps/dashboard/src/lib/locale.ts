import { localeCookieDomain } from "@papersearch/ui/locale-cookie";
import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl, setCookie } from "@tanstack/react-start/server";
import type { Locale } from "../paraglide/runtime";
import { cookieMaxAge, cookieName, isLocale } from "../paraglide/runtime";

const saveLocale = createServerFn({ method: "POST" })
  .validator((value: Locale) => {
    if (!isLocale(value)) {
      throw new Error("Invalid locale");
    }
    return value;
  })
  .handler(({ data }) => {
    const url = getRequestUrl();
    setCookie(cookieName, data, {
      domain: localeCookieDomain(url.hostname),
      httpOnly: true,
      maxAge: cookieMaxAge,
      path: "/",
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
  });

export async function setLocale(data: Locale) {
  await saveLocale({ data });
  window.location.reload();
}
