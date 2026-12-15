import { id } from "@papersearch/contracts";
import { Schema } from "effect";

export const identified = Schema.Struct({ id });
export const accepted = Schema.Struct({ ok: Schema.Literal(true) });
export const invitation = Schema.Struct({ code: id });
export const members = Schema.Array(Schema.Struct({ email: Schema.String }));
export const authenticated = Schema.Struct({
  user: Schema.Struct({ id: Schema.String }),
});
export const reset = Schema.Struct({ status: Schema.Literal(true) });
export const signedOut = Schema.Struct({ success: Schema.Literal(true) });
