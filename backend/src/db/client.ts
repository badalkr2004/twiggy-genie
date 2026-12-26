import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle as lite } from "drizzle-orm/pglite";
import { migrate as liteMigrate } from "drizzle-orm/pglite/migrator";
import { env } from "../config/env.js";

const inMemory = env.DATABASE_URL === "memory"; // used by tests only
export const db = inMemory
  ? (lite() as unknown as ReturnType<typeof drizzle>)
  : drizzle(env.DATABASE_URL);

export const runMigrations = () =>
  inMemory
    ? liteMigrate(db as never, { migrationsFolder: "drizzle" })
    : migrate(db, { migrationsFolder: "drizzle" });
