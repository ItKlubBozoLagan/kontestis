import { defineSqlMigration } from "./types";

const sql = `
ALTER TABLE contests ADD COLUMN show_ranks_on_leaderboard boolean NOT NULL DEFAULT true;
`;

export const migration0003 = defineSqlMigration({
    version: 3,
    name: "contest_show_ranks",
    sql,
});
