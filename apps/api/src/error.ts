import { Data } from "effect";
export class Problem extends Data.TaggedError("Problem")<{
  status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 503;
  code: string;
}> {}

export const invalid = new Problem({ status: 400, code: "invalid" });

export const unavailable = new Problem({ status: 503, code: "unavailable" });
