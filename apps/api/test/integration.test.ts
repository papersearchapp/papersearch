import { expect, mock, test } from "bun:test";
import { detail, home, id, listing } from "@papersearch/contracts";
import { Schema } from "effect";

test.skipIf(process.env.INTEGRATION !== "1")(
  "immediate signup, private invitations, isolated objects, search and retry",
  async () => {
    const messages = new Map<string, string>();
    mock.module("nodemailer", () => ({
      createTransport: () => ({
        sendMail: ({ to, text }: { to: string; text: string }) => {
          messages.set(to, text);
          return Promise.resolve();
        },
        close: () => undefined,
      }),
    }));
    process.env.SMTP_URL = "smtp://127.0.0.1:1";
    process.env.MAIL_FROM = "papersearch@example.test";

    const { api, runtime } = await import("../src/app");
    const base = `${process.env.PUBLIC_URL ?? "http://localhost:43170"}/api/`;
    const testClient = `192.0.2.${1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 253)}`;
    const password = crypto.randomUUID();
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
    async function signup() {
      const email = `${crypto.randomUUID()}@example.test`;
      const login = await request("auth/sign-up/email", "", {
        name: "Tester",
        email,
        password,
      });
      const token = login.headers.get("set-auth-token") ?? "";
      expect(token.length).toBeGreaterThan(20);
      const profile = Schema.decodeUnknownSync(home)(
        await (await request("home", token)).json()
      );
      return { token, email, space: profile.spaces[0].id };
    }
    try {
      await request("home", "", undefined, 401);
      const a = await signup(),
        b = await signup();
      const root = `spaces/${a.space}/`;
      const docs = `${root}documents`;
      await request(docs, b.token, undefined, 403);
      await request("spaces", a.token, { name: "   " }, 400);
      await request("spaces/not-a-uuid/documents", a.token, undefined, 400);
      await request(`${root}members`, a.token, { email: "not-an-email" }, 400);
      await request("invites", a.token, { code: "not-a-uuid" }, 400);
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
      const key = Schema.decodeUnknownSync(id)(
        (await (await request(docs, a.token, data, 202)).json()).id
      );
      await request(docs, a.token, data, 409);
      await request(`${docs}/${key}/retry?mode=invalid`, a.token, {}, 400);
      await request(`${docs}/${key}/original`, b.token, undefined, 403);
      await request(`${docs}/${key}/detail`, b.token, undefined, 403);
      await request(`${docs}/${key}/thumbnail`, b.token, undefined, 403);
      await request(`${docs}/${key}/retry`, b.token, {}, 403);
      await request(`${docs}/${key}/delete`, b.token, {}, 403);
      await request(
        `spaces/${b.space}/documents/${key}/delete`,
        b.token,
        {},
        404
      );
      await request(`${docs}/${key}/delete`, a.token, undefined, 404);
      const { code } = await (
        await request(`${root}members`, a.token, { email: b.email })
      ).json();
      expect(
        Schema.decodeUnknownSync(home)(
          await (await request("home", b.token)).json()
        ).invites
      ).toHaveLength(0);
      await request("invites", a.token, { code }, 404);
      await request("invites", b.token, { code });
      await request("invites", b.token, { code }, 404);
      await request(`${root}members`, a.token, { email: b.email }, 409);
      await request(`${root}members`, b.token, undefined, 403);
      await request(`${root}members`, b.token, { email: a.email }, 403);
      const members = await (await request(`${root}members`, a.token)).json();
      expect(members).toEqual(
        expect.arrayContaining([{ email: a.email }, { email: b.email }])
      );
      expect(
        await (await request(`${docs}/${key}/original`, b.token)).text()
      ).toContain("PS12345");
      if (process.env.WITH_WORKER) {
        for (const step of ["metadata", "embeddings", "ocr", "done"]) {
          for (let i = 0; i < 140; i++) {
            const rows = Schema.decodeUnknownSync(listing)(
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
          const processed = Schema.decodeUnknownSync(detail)(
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
        await request(`${docs}/${key}/delete`, a.token, {});
        for (const asset of ["original", "thumbnail", "detail"]) {
          await request(`${docs}/${key}/${asset}`, b.token, undefined, 404);
        }
        expect(
          Schema.decodeUnknownSync(listing)(
            await (await request(docs, a.token)).json()
          )
        ).toHaveLength(0);
        await request(`${docs}/${key}/delete`, a.token, {}, 404);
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

      await request("auth/request-password-reset", "", {
        email: b.email,
        redirectTo: `${new URL(base).origin}/`,
      });
      const recovery = messages.get(b.email)?.match(/https?:\/\/\S+/u)?.[0];
      if (!recovery?.startsWith(`${base}auth/reset-password/`)) {
        throw new Error("Missing password reset link");
      }
      const reset = await request(
        recovery.slice(base.length),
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

      await request("auth/sign-out", a.token, {});
      await request("home", a.token, undefined, 401);
    } finally {
      await runtime.dispose();
    }
  },
  300_000
);
