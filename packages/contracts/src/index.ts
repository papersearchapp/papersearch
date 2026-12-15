import { Effect, Schema } from "effect";
import { authFailureReason, modes, stages, statuses } from "./shared";

export { documentProgress, modes, stages, statuses, steps } from "./shared";

export const id = Schema.String.check(Schema.isUUID());

export const email = Schema.String.check(
  Schema.isPattern(/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u)
);

export const space = Schema.Struct({
  id,
  name: Schema.String,
  admin: Schema.Boolean,
});

export const home = Schema.Struct({
  email,
  spaces: Schema.Array(space),
  invites: Schema.Array(Schema.Struct({ id, name: Schema.String })),
});

export const retryMode = Schema.Literals(modes);

export const documentRow = Schema.Struct({
  id,
  name: Schema.String,
  mime: Schema.String,
  stage: Schema.optional(Schema.NullOr(Schema.Literals(stages))),
  status: Schema.Literals(statuses),
  created: Schema.String,
  preview: Schema.Boolean,
  reason: Schema.NullOr(Schema.String),
  kind: Schema.NullOr(Schema.String),
  dates: Schema.Array(Schema.String),
  tags: Schema.Array(Schema.String),
  issuer: Schema.NullOr(Schema.String),
});

export const listing = Schema.Array(documentRow);

const field = Schema.Struct({
  type: Schema.String,
  original: Schema.String,
  source: Schema.Struct({
    page: Schema.Number,
    offset: Schema.Number,
    line: Schema.String,
  }),
});

const generated = Schema.Struct({
  values: Schema.Struct({
    summary: Schema.optional(Schema.NullOr(Schema.String)),
    title: Schema.optional(Schema.NullOr(Schema.String)),
  }),
});

export const detail = Schema.Struct({
  pages: Schema.Array(
    Schema.Struct({ number: Schema.Number, normalized: Schema.String })
  ),
  result: Schema.NullOr(
    Schema.Struct({
      fields: Schema.Array(field),
      generated: Schema.optional(Schema.NullOr(generated)),
      neighbors: Schema.optional(
        Schema.Array(
          Schema.Struct({ id, relation: Schema.NullOr(Schema.String) })
        )
      ),
    })
  ),
});

export const job = Schema.Struct({
  id,
  revision: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});

export type Home = typeof home.Type;

export type Paper = typeof documentRow.Type;

export const authFailure = Effect.fn("Auth.failure")(function* (
  path: string,
  status: number,
  body: unknown
) {
  const { code } = yield* Schema.decodeUnknownEffect(
    Schema.Struct({ code: Schema.String })
  )(body).pipe(Effect.orElseSucceed(() => ({ code: "" })));
  return authFailureReason(path, status, code);
});
