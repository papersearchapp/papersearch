import { z } from "zod";
import { digest } from "./validate";

const word = z.object({
  line: z.string(),
  confidence: z.number(),
  text: z.string(),
  box: z.array(z.number()).length(4),
});
export const parsed = z.object({
  number: z.number().int().positive(),
  raw: z.string(),
  method: z.enum(["native", "ocr"]),
  confidence: z.number().nullable(),
  words: z.array(word),
  metadata: z.record(z.string(), z.unknown()),
});
export type Page = z.infer<typeof parsed>;
export function normalize(raw: string) {
  return raw
    .normalize("NFC")
    .replaceAll("\u00ad", "")
    .replace(/(\p{Ll})-\r?\n(?=\p{Ll})/gu, "$1")
    .replace(/\r\n?/gu, "\n")
    .replace(/[ \t]+/gu, " ")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}
function blockType(line: string) {
  if (/\S\s{2,}\S|\t/u.test(line)) {
    return "table";
  }
  if (/^[-•*]|^\d+\. /u.test(line)) {
    return "list";
  }
  if (/^.{1,36}: /u.test(line)) {
    return "field";
  }
  if (line.length < 80 && line === line.toUpperCase() && /\p{L}/u.test(line)) {
    return "heading";
  }
  return "paragraph";
}
export function structure(input: Page[]) {
  const edges = input.map((p) => {
    const lines = p.raw.trim().split("\n");
    return [lines[0], lines.at(-1)];
  });
  return input.map((p) => {
    const blocks = p.raw
      .split("\n")
      .map((line, i) => ({
        id: `${p.number}.${i}`,
        type: blockType(line),
        text: normalize(line),
      }))
      .filter((b) => b.text);
    const normalized = normalize(
      p.raw
        .trim()
        .split("\n")
        .filter((line, i, lines) => {
          const edge = i === 0 ? 0 : i === lines.length - 1 ? 1 : -1;
          return (
            edge < 0 ||
            /\d/u.test(line) ||
            edges.length < 3 ||
            !edges.every((pair) => pair[edge] === line)
          );
        })
        .join("\n")
    );
    return { ...p, normalized, blocks };
  });
}
export type Structured = ReturnType<typeof structure>[number];
export function ibanValid(value: string) {
  const key = value.replaceAll(" ", "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/u.test(key)) {
    return false;
  }
  let rem = 0;
  for (const c of key.slice(4) + key.slice(0, 4)) {
    const n = Number.parseInt(c, 36);
    rem = (rem * (n > 9 ? 100 : 10) + n) % 97;
  }
  return rem === 1;
}
const rules = {
  date: /\b(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/gu,
  amount:
    /(?:[$€£]|EUR|USD|GBP) *-?[\d.,]{1,28}|-?\d[\d.,]{0,28} {0,8}(?:[$€£]|EUR|USD|GBP)/giu,
  currency: /[$€£]|\b(?:EUR|USD|GBP|CHF)\b/gu,
  iban: /\b(?:DE\d{2}(?: ?\d){18}|[A-Z]{2}\d{2}[A-Z0-9]{11,30})\b/gu,
  bic: /\bBIC[: ]+[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?\b/gu,
  email: /[\w.+-]{1,64}@[\w.-]{1,255}\.\w{2,24}/gu,
  phone: /(?:\+\d|\b0)[\d ()/-]{7,20}\d/gu,
  url: /https?:\/\/[^\s]+/gu,
  invoice:
    /(?:Rechnung|invoice) *(?:s?[- ]?(?:nr\.?|nummer|number|no\.?)|#)[: #]*[\w/-]+/giu,
  customer:
    /(?:kundennummer|kunden-nr\.?|customer (?:id|number))[: ]+[\w/-]+/giu,
  contract:
    /(?:vertragsnummer|vertrags-nr\.?|contract (?:id|number))[: ]+[\w/-]+/giu,
  tax: /(?:Steuernummer|Steuer-ID|Tax ID)[: ]+[\d/]+/giu,
  vat: /\bDE\d{9}\b/gu,
  postal: /\b\d{5}(?= [A-ZÄÖÜ])/gu,
  reference:
    /(?:Verwendungszweck|Referenz|payment reference)[: ]+[^\n]{1,80}/giu,
};
export function extract(page: Structured) {
  const boxes = new Map<string, number[] | null>();
  for (const w of page.words) {
    boxes.set(w.text, boxes.has(w.text) ? null : w.box);
  }
  return Object.entries(rules).flatMap(([type, regex]) =>
    Array.from(Iterator.from(page.raw.matchAll(regex)).take(250), (m) => {
      const original = m[0],
        offset = m.index;
      const start = page.raw.lastIndexOf("\n", offset) + 1;
      const line = page.raw.slice(start, start + 500).split("\n", 1)[0];

      return {
        type,
        original,
        source: {
          page: page.number,
          offset,
          line,
          box: boxes.get(original) ?? null,
        },
        validation:
          type === "iban"
            ? ibanValid(original)
              ? "verified"
              : "invalid"
            : "direct",
      };
    })
  );
}
export const categories: Record<string, string[]> = {
  Invoice: ["rechnung", "invoice"],
  Receipt: ["quittung", "kassenbon", "receipt"],
  Contract: ["vertrag", "contract"],
  Insurance: ["versicherung", "insurance"],
  "Bank statement": ["kontoauszug", "bank statement"],
  "Tax document": ["steuerbescheid", "tax return"],
  "Medical document": ["arztbrief", "befund", "diagnosis"],
  "Government document": ["behörde", "bescheid", "government"],
  Letter: ["sehr geehrte", "dear "],
  Certificate: ["zeugnis", "zertifikat", "certificate"],
  Payslip: ["gehaltsabrechnung", "payslip"],
  "Utility bill": ["stromabrechnung", "utility bill"],
  Subscription: ["abonnement", "subscription"],
  Other: [],
};
export function classify(text: string, types = categories) {
  const lower = text.toLowerCase();
  return Object.entries(types)
    .map(([kind, words]) => ({
      kind,
      method: "keyword",
      hits: words.filter((w) => lower.includes(w.toLowerCase())),
    }))
    .filter((c) => c.hits.length)
    .sort((a, b) => b.hits.length - a.hits.length);
}
export function simhash(text: string) {
  const votes = new Array(64).fill(0);
  for (const token of text
    .toLowerCase()
    .match(/\p{L}+|\d+/gu)
    ?.slice(0, 30_000) ?? []) {
    const bits = BigInt(`0x${digest(token).slice(0, 16)}`)
      .toString(2)
      .padStart(64, "0");
    for (let i = 0; i < 64; i++) {
      votes[i] += bits[i] === "1" ? 1 : -1;
    }
  }
  return votes.map((n) => (n > 0 ? "1" : "0")).join("");
}
export function analyze(input: Page[], types = categories) {
  const pages = structure(input);
  const text = pages.map((p) => p.normalized).join("\f");
  const candidates = classify(text, types);
  const fields = pages.flatMap(extract);
  const deadlines = fields
    .filter(
      (f) =>
        f.type === "date" &&
        /(?:fällig|zahlbar bis|due(?: date)?|deadline|frist)[: ]*(?:am )?$/iu.test(
          f.source.line.split(f.original)[0]
        )
    )
    .map((f) => f.original);
  return {
    pages,
    info: {
      textHash: digest(text),
      simhash: simhash(text),
      kind: candidates[0]?.kind ?? "Other",
      candidates,
      fields,
      deadlines: [...new Set(deadlines)],
      language: /\b(?:der|und|die|rechnung|vertrag)\b/iu.test(text)
        ? "de"
        : /\b(?:the|and|invoice|contract)\b/iu.test(text)
          ? "en"
          : null,
    },
  };
}
