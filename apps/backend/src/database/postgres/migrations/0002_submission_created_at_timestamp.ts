import { defineSqlMigration } from "./types";

const sql = `
-- submissions.created_at was created as a day-only "date" by mistake. The submission snowflake
-- holds the real creation time in milliseconds since 2022-01-01 (the sunflake default epoch).
ALTER TABLE submissions
    ALTER COLUMN created_at TYPE timestamptz
    USING to_timestamp(((id >> 22) + 1640995200000) / 1000.0);
`;

export const migration0002 = defineSqlMigration({
    version: 2,
    name: "submission_created_at_timestamp",
    sql,
});
