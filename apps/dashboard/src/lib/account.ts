import { createServerFn } from "@tanstack/react-start";
import { getCookie, getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { authMiddleware } from "@/lib/middleware";
import { runtime } from "@/lib/runtime.server";
import { createSpace, listSpaces } from "@/lib/space.server";

const spaceCookie = "pilot.space";

export const getAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context: { user } }) =>
    runtime
      .runPromise(listSpaces(user.id), { signal: getRequest().signal })
      .then((spaces) => {
        const saved = getCookie(spaceCookie);

        return {
          currentSpaceId:
            spaces.find(({ id }) => id === saved)?.id ?? spaces[0]?.id,
          account: {
            id: user.id,
            name: user.name || user.email,
            email: user.email,
          },
          spaces,
        };
      })
  );

export function rememberSpace(id: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";

  // biome-ignore lint/suspicious/noDocumentCookie: Persist the selected space synchronously, including on HTTP.
  document.cookie = `${spaceCookie}=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export const spaceName = z.string().trim().min(1).max(80);

export const submitSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(spaceName)
  .handler(({ context: { user }, data }) =>
    runtime.runPromise(createSpace(user.id, data), {
      signal: getRequest().signal,
    })
  );
