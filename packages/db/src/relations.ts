import type { ExtractTablesFromSchema, RelationsBuilder } from "drizzle-orm";
import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";
import { authRelations } from "./schema/auth";
import { documentRelations } from "./schema/documents";
import { workspaceRelations } from "./schema/workspaces";

export type SchemaRelations = RelationsBuilder<
  ExtractTablesFromSchema<typeof schema>
>;

export const relations = defineRelations(schema, (r) => ({
  ...authRelations(r),
  ...workspaceRelations(r),
  ...documentRelations(r),
}));
