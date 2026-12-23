import { appendResponseHeader } from "@tanstack/react-start/server";

export function forwardCookies(cookies: string[]) {
  for (const cookie of cookies) {
    appendResponseHeader("Set-Cookie", cookie);
  }
}
