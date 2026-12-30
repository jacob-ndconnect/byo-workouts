import type { Migration } from "@/data/migrations/types";

/** Test-only migration. Never ship in appMigrations. */
export const migration14: Migration = {
  version: "1.4",
  sql: `
ALTER TABLE defaults ADD COLUMN migration_probe TEXT;
UPDATE meta SET schema_version = '1.4' WHERE id = 1;
`,
};
