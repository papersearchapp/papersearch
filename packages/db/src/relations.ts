import type { ExtractTablesFromSchema, RelationsBuilder } from "drizzle-orm";
import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";
import { authRelations } from "./schema/auth";
import { spaceRelations } from "./schema/spaces";

export type SchemaRelations = RelationsBuilder<
  ExtractTablesFromSchema<typeof schema>
>;

export const relations = defineRelations(schema, (r) => ({
  ...authRelations(r),
  ...spaceRelations(r),
}));
