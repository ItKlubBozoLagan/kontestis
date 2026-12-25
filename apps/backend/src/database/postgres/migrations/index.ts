import { migrationInitial } from "./0001_initial";
import { migration0002 } from "./0002_submission_created_at_timestamp";
import { migration0003 } from "./0003_contest_show_ranks";
import { migration0004 } from "./0004_rating_system";
import { PostgresMigration } from "./types";

export const postgresMigrations: readonly PostgresMigration[] = [
    migrationInitial,
    migration0002,
    migration0003,
    migration0004,
];
