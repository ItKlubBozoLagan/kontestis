/* eslint-env jest */

import { Database } from "../database/Database";
import { runPostgresMigrations } from "../database/postgres/runMigrations";
import { updateContestMemberScore } from "./evaluation";

describe("contest member score updates", () => {
    const contestId = 900_000_000_000_000_031n;
    const problemId = 900_000_000_000_000_032n;
    const userId = 900_000_000_000_000_033n;
    const member = { contest_id: contestId, user_id: userId };

    // read straight from the table so the assertion does not depend on hydration
    const storedScore = async () => {
        const result = await Database.rawWithParams<{ score: number }>(
            "SELECT score FROM contest_member_scores WHERE contest_id = $1 AND problem_id = $2",
            [contestId, problemId]
        );

        return result.rows[0]?.score;
    };

    beforeAll(async () => {
        await Database.awaitConnection();
        await runPostgresMigrations(Database);
        await Database.rawWithParams(
            `INSERT INTO contests (id, start_time, duration_seconds)
             VALUES ($1, now() - interval '1 hour', 7200)`,
            [contestId]
        );
        await Database.rawWithParams("INSERT INTO problems (id, contest_id) VALUES ($1, $2)", [
            problemId,
            contestId,
        ]);
        await Database.rawWithParams(
            `INSERT INTO contest_members (id, contest_id, user_id, contest_permissions)
             VALUES ($2, $1, $2, 0)`,
            [contestId, userId]
        );
    });

    afterAll(async () => {
        await Database.rawWithParams("DELETE FROM contest_members WHERE contest_id = $1", [
            contestId,
        ]);
        await Database.deleteFrom("problems", "*", { id: problemId });
        await Database.deleteFrom("contests", "*", { id: contestId });
        await Database.shutdown();
    });

    it("reads a member's scores when only some key columns are selected", async () => {
        await updateContestMemberScore(problemId, userId, new Date(), 40);

        const row = await Database.selectOneFrom("contest_members", ["id", "score"], member);

        expect(row?.score).toEqual({ [problemId.toString()]: 40 });
    });

    it("keeps the best score when a later submission scores lower", async () => {
        await updateContestMemberScore(problemId, userId, new Date(), 100);
        await updateContestMemberScore(problemId, userId, new Date(), 40);
        await updateContestMemberScore(problemId, userId, new Date(), 0);

        expect(await storedScore()).toBe(100);
    });
});
