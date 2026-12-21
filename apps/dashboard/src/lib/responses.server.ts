import { id } from "@papersearch/contracts";
import { Schema } from "effect";

export const identified = Schema.Struct({ id });
export const accepted = Schema.Struct({ ok: Schema.Literal(true) });
export const invitation = Schema.Struct({ code: id });
export const members = Schema.Array(Schema.Struct({ email: Schema.String }));
