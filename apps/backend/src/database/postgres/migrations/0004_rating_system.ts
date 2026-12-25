import { defineSqlMigration } from "./types";

// Everybody starts again at 1200 and the rating task rates all past contests, since none of them
//  has `ratings_applied`. That column replaces `elo_applied`, which stays in the table and says that
//  every contest is rated: a backend of the previous version that is still running would otherwise
//  rate contests its own way.
//
// Differences between ratings are twice as large as before, so the difficulties that were
//  calculated for rated contests move from the old scale around 1000 to the new one around 1200.
const sql = `
CREATE TABLE elo_history (
    contest_id bigint NOT NULL,
    user_id bigint NOT NULL,
    ended_at timestamptz NOT NULL,
    score integer NOT NULL,
    elo integer NOT NULL,
    PRIMARY KEY (contest_id, user_id)
);
CREATE INDEX elo_history_user_id_idx ON elo_history(user_id);

ALTER TABLE contests ADD COLUMN ratings_applied boolean NOT NULL DEFAULT false;
ALTER TABLE contests ADD COLUMN results_frozen boolean NOT NULL DEFAULT false;

ALTER TABLE organisation_members ADD COLUMN rated_contests integer NOT NULL DEFAULT 0;
UPDATE organisation_members SET elo = 1200;

DELETE FROM problem_tags
USING problem_tags higher
WHERE problem_tags.problem_id = higher.problem_id
  AND problem_tags.tag ~ '^\\*\\d{1,5}$'
  AND higher.tag ~ '^\\*\\d{1,5}$'
  AND (substr(problem_tags.tag, 2)::integer, problem_tags.tag)
      < (substr(higher.tag, 2)::integer, higher.tag);

UPDATE problem_tags
SET tag = '*' || GREATEST(400, 2 * substr(problem_tags.tag, 2)::integer - 800)
FROM problems
JOIN contests ON contests.id = problems.contest_id
WHERE problems.id = problem_tags.problem_id
  AND contests.elo_applied
  AND problem_tags.tag ~ '^\\*\\d{1,5}$';

UPDATE contests SET elo_applied = true WHERE NOT elo_applied;
`;

export const migration0004 = defineSqlMigration({
    version: 4,
    name: "rating_system",
    sql,
});
