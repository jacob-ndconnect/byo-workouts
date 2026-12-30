import type { Migration } from "./types";

export const migration13: Migration = {
  version: "1.3",
  sql: `
ALTER TABLE defaults ADD COLUMN weight_unit TEXT NOT NULL DEFAULT 'lb';
UPDATE meta SET schema_version = '1.3' WHERE id = 1;
`,
};
