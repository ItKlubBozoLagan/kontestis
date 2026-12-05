import { migrationInitial } from "./0001_initial";
import { migration0002 } from "./0002_submission_created_at_timestamp";
import { PostgresMigration } from "./types";

export const postgresMigrations: readonly PostgresMigration[] = [migrationInitial, migration0002];
