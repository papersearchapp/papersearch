import { Config, Schema } from "effect";

export const databaseUrl = Config.schema(
  Schema.Redacted(
    Schema.String.check(
      Schema.isPattern(/^postgres(?:ql)?:/u),
      Schema.makeFilter((value) => URL.canParse(value))
    )
  ),
  "DATABASE_URL"
);
