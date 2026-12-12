import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("Missing database URL");
}
const client = postgres(url, { max: 1 });
try {
  await migrate(drizzle(client), {
    migrationsFolder: `${import.meta.dir}/migrations`,
  });
} finally {
  await client.end();
}
