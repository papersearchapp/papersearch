import { expect, test } from "bun:test";
import { detail, home, id, listing } from "@papersearch/contracts";

test.skipIf(process.env.INTEGRATION !== "1")(
  "immediate signup, private invitations, isolated objects, search and retry",
  async () => {
    const { api, runtime } = await import("./index");
    const base = "http://localhost:43170/api/";
    const testClient = `192.0.2.${1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 253)}`;
    const password = crypto.randomUUID();
    const inbox = "http://127.0.0.1:58025/api/v1/";
    async function request(
      path: string,
      token = "",
      body?: Record<string, string> | FormData,
      status = 200
    ) {
      const headers = new Headers({
        "x-real-ip": testClient,
        "x-papersearch-native": "1",
      });
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      if (body && !(body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
      }
      const response = await api.request(base + path, {
        method: body ? "POST" : "GET",
        headers,
        body: body instanceof FormData ? body : JSON.stringify(body),
      });
      expect(response.status, path).toBe(status);
      return response;
    }
    async function link(email: string, reset = false) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const box = await (
          await fetch(`${inbox}search?query=to:${encodeURIComponent(email)}`)
        ).json();
        const key = box.messages[0]?.ID;
        if (key) {
          const item = await (await fetch(`${inbox}message/${key}`)).json();
          const url = new URL(item.Text.match(/https?:\/\/\S+/u)[0]);
          if (!reset || url.pathname.includes("reset-password")) {
            return url;
          }
        }
        await Bun.sleep(200);
      }
      throw new Error("Missing message");
    }
    async function signup() {
      const email = `${crypto.randomUUID()}@example.test`;
      const login = await request("auth/sign-up/email", "", {
        name: "Tester",
        email,
        password,
      });
      const token = login.headers.get("set-auth-token") ?? "";
      expect(token.length).toBeGreaterThan(20);
      const profile = home.parse(await (await request("home", token)).json());
      return { token, email, space: profile.spaces[0].id };
    }
    try {
      await request("home", "", undefined, 401);
      const a = await signup(),
        b = await signup();
      const root = `spaces/${a.space}/`;
      const docs = `${root}documents`;
      await request(docs, b.token, undefined, 403);
      const data = new FormData();
      data.set(
        "file",
        new File(
          [
            "Rechnung Nr. PS12345\nGesamt 119,00 EUR\nZahlbar bis 21.12.2026\nSuchbegriff",
          ],
          "sample.txt"
        )
      );
      const key = id.parse(
        (await (await request(docs, a.token, data, 202)).json()).id
      );
      await request(docs, a.token, data, 409);
      await request(`${docs}/${key}/original`, b.token, undefined, 403);
      const { code } = await (
        await request(`${root}members`, a.token, { email: b.email })
      ).json();
      expect(
        home.parse(await (await request("home", b.token)).json()).invites
      ).toHaveLength(0);
      await request("invites", a.token, { code }, 404);
      await request("invites", b.token, { code });
      await request("invites", b.token, { code }, 404);
      await request(`${root}members`, b.token, { email: a.email }, 403);
      expect(
        await (await request(`${docs}/${key}/original`, b.token)).text()
      ).toContain("PS12345");
      if (process.env.WITH_WORKER) {
        for (const step of ["metadata", "embeddings", "ocr", "done"]) {
          for (let i = 0; i < 140; i++) {
            const rows = listing.parse(
              await (await request(`${docs}?q=Suchbegriff`, a.token)).json()
            );
            if (rows[0]?.status === "ready") {
              expect(rows[0].stage).toBeNull();
              break;
            }
            if (i === 139) {
              throw new Error("Indexing timeout");
            }
            await Bun.sleep(500);
          }
          const processed = detail.parse(
            await (await request(`${docs}/${key}/detail`, a.token)).json()
          );
          expect(processed.pages[0].normalized).toContain("Suchbegriff");
          expect(
            processed.result?.fields.some((f) => f.original === "119,00 EUR")
          ).toBe(true);
          if (step !== "done") {
            await request(`${docs}/${key}/retry?mode=${step}`, a.token, {});
          }
        }
      }
      const browser = await fetch(`${base}auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: new URL(base).origin,
        },
        body: JSON.stringify({ email: b.email, password }),
      });
      expect(browser.status).toBe(200);
      expect(browser.headers.has("set-auth-token")).toBe(false);
      const cookie = browser.headers.get("set-cookie") ?? "";
      expect(cookie.toLowerCase().includes("httponly")).toBe(true);
      expect(
        (
          await fetch(`${base}home`, {
            headers: { cookie: cookie.split(";")[0] },
          })
        ).status
      ).toBe(200);
      expect(
        (
          await fetch(`${base}spaces`, {
            method: "POST",
            headers: {
              Origin: "https://other.invalid",
              cookie: cookie.split(";")[0],
            },
          })
        ).status
      ).toBe(403);
      if (process.env.SMTP_URL === "smtp://127.0.0.1:51025") {
        await request("auth/request-password-reset", "", {
          email: b.email,
          redirectTo: `${new URL(base).origin}/`,
        });
        const recovery = await link(b.email, true);
        const reset = await request(
          recovery.href.slice(base.length),
          "",
          undefined,
          302
        );
        const token = new URL(
          reset.headers.get("location") ?? base
        ).searchParams.get("token");
        if (!token) {
          throw new Error("Missing reset redirect");
        }
        await request("auth/reset-password", "", {
          token,
          newPassword: crypto.randomUUID(),
        });
        await request("home", b.token, undefined, 401);
      }
      await request("auth/sign-out", a.token, {});
      await request("home", a.token, undefined, 401);
    } finally {
      await runtime.dispose();
    }
  },
  300_000
);
