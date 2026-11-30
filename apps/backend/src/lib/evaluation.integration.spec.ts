/* eslint-env jest */

import { Database } from "../database/Database";
import { runPostgresMigrations } from "../database/postgres/runMigrations";
import { evaluateCluster, updateContestMemberScore } from "./evaluation";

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

    it("stores the time of a submission, not only its day", async () => {
        const submissionId = 900_000_000_000_000_034n;
        const createdAt = new Date("2026-11-07T10:17:20.121Z");

        try {
            await Database.rawWithParams(
                "INSERT INTO submissions (id, problem_id, user_id, created_at) VALUES ($1, $2, $3, $4)",
                [submissionId, problemId, userId, createdAt]
            );

            const submission = await Database.selectOneFrom("submissions", ["created_at"], {
                id: submissionId,
            });

            expect(submission?.created_at).toEqual(createdAt);
        } finally {
            await Database.deleteFrom("submissions", "*", { id: submissionId });
        }
    });

    it("does not pass a cluster whose testcases cannot be used", async () => {
        const clusterId = 900_000_000_000_000_035n;
        const submissionId = 900_000_000_000_000_036n;

        try {
            await Database.rawWithParams(
                `INSERT INTO clusters (id, problem_id, awarded_score, is_sample, status)
                 VALUES ($1, $2, 100, false, 'uncached')`,
                [clusterId, problemId]
            );
            // a manual testcase whose output was never uploaded
            await Database.rawWithParams(
                `INSERT INTO testcases (id, cluster_id, input_type, input_file, output_type, status)
                 VALUES ($1, $1, 'manual', 'input', 'manual', 'not-ready')`,
                [clusterId]
            );

            const cluster = await Database.selectOneFrom("clusters", "*", { id: clusterId });
            const result = await evaluateCluster(
                {
                    problemId,
                    language: "python",
                    code: "",
                    evaluation_variant: "plain",
                    legacy_evaluation: false,
                },
                cluster!,
                { time_limit_millis: 1000, memory_limit_megabytes: 64 },
                { id: submissionId, user_id: userId, language: "python", code: "" } as never
            );
            const stored = await Database.selectFrom("cluster_submissions", ["id"], {
                submission_id: submissionId,
            });

            expect(result).toBeUndefined();
            expect(stored).toHaveLength(0);
        } finally {
            await Database.rawWithParams("DELETE FROM cluster_submissions WHERE cluster_id = $1", [
                clusterId,
            ]);
            await Database.deleteFrom("testcases", "*", { id: clusterId });
            await Database.deleteFrom("clusters", "*", { id: clusterId });
        }
    });

    it("keeps the best score when a later submission scores lower", async () => {
        await updateContestMemberScore(problemId, userId, new Date(), 100);
        await updateContestMemberScore(problemId, userId, new Date(), 40);
        await updateContestMemberScore(problemId, userId, new Date(), 0);

        expect(await storedScore()).toBe(100);
    });
});
