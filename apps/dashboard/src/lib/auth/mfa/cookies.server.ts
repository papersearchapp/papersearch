import { appendResponseHeader } from "@tanstack/react-start/server";
export function forwardCookies(headers: Headers) {
  for (const cookie of headers.getSetCookie()) {
    appendResponseHeader("Set-Cookie", cookie);
  }
}
