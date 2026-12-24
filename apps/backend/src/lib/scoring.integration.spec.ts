/* eslint-env jest */

import { Server } from "node:http";

import { AdminPermissions, Submission } from "@kontestis/models";
import { EMPTY_PERMISSIONS, grantPermission } from "permissio";
import superjson from "superjson";
import request from "supertest";

import { createApp } from "../app";
import { Database } from "../database/Database";
import { runPostgresMigrations } from "../database/postgres/runMigrations";
import { Repositories } from "../repositories/Repositories";
import { generateJwt } from "./auth";
import { storeSubmission } from "./evaluation";

const BASE = 900_000_000_000_001_000n;
const MINUTE = 60 * 1000;

const contestId = BASE;
const adminId = BASE + 1n;
const [ana, borna, cvita] = [BASE + 11n, BASE + 12n, BASE + 13n];
const [sum, graph] = [BASE + 21n, BASE + 22n];
const [easy, hard, only] = [BASE + 31n, BASE + 32n, BASE + 33n];

const start = new Date(Date.now() - 180 * MINUTE);
const during = (minutes: number) => new Date(start.getTime() + minutes * MINUTE);

type Result = [cluster: bigint, verdict: string, score: number];

const submit = async (
    id: bigint,
    user: bigint,
    problem: bigint,
    time: Date,
    verdict: string,
    results: Result[],
    score = results.reduce((total, result) => total + result[2], 0)
) => {
    await Database.insertInto("submissions", {
        id,
        user_id: user,
        problem_id: problem,
        created_at: time,
        awarded_score: score,
        verdict,
        samples_passed: true,
    } as Partial<Submission>);

    for (const [index, [cluster, clusterVerdict, points]] of results.entries()) {
        const rowId = id * 10n + BigInt(index);

        await Database.rawWithParams(
            `INSERT INTO cluster_submissions (id, submission_id, cluster_id, verdict, awarded_score)
             VALUES ($1, $2, $3, $4, $5)`,
            [rowId, id, cluster, clusterVerdict, points]
        );
        await Database.rawWithParams(
            `INSERT INTO testcase_submissions (id, cluster_submission_id, testcase_id, verdict, awarded_score)
             VALUES ($1, $1, $2, $3, $4)`,
            [rowId, cluster, clusterVerdict, points]
        );
    }
};

const setScore = (user: bigint, problem: bigint, score: number, map = "score" as const) =>
    Database.setMapEntry({ id: user, contest_id: contestId, user_id: user }, map, problem, score);

const chooseFinal = async (submission: bigint, score: number, reviewed: boolean) => {
    await Database.insertInto("exam_final_submissions", {
        id: submission,
        contest_id: contestId,
        user_id: ana,
        submission_id: submission,
        final_score: score,
        reviewed,
    });
    await Database.setMapEntry(
        { id: ana, contest_id: contestId, user_id: ana },
        "exam_score",
        sum,
        score
    );
};

const finalScore = async () => {
    const [final] = await Database.selectFrom("exam_final_submissions", ["final_score"], {
        contest_id: contestId,
    });
    const [member] = await Database.selectFrom("contest_members", ["exam_score"], {
        contest_id: contestId,
        user_id: ana,
    });

    return [final?.final_score, member.exam_score[sum.toString()]];
};

const submission = async (id: bigint) => {
    const row = await Database.selectOneFrom("submissions", ["awarded_score", "verdict"], {
        id,
    });

    return [row?.awarded_score, row?.verdict];
};

const cleanUp = async () => {
    const range = [BASE, BASE + 999n];

    await Database.rawWithParams("DELETE FROM testcase_submissions WHERE id BETWEEN $1 AND $2", [
        BASE * 10n,
        (BASE + 999n) * 10n,
    ]);
    await Database.rawWithParams("DELETE FROM cluster_submissions WHERE id BETWEEN $1 AND $2", [
        BASE * 10n,
        (BASE + 999n) * 10n,
    ]);

    for (const table of [
        "exam_final_submissions",
        "contest_members",
        "submissions",
        "testcases",
        "clusters",
        "problems",
        "contests",
        "users",
    ])
        await Database.rawWithParams(`DELETE FROM ${table} WHERE id BETWEEN $1 AND $2`, range);
};

const rejudge = async (id: bigint, score: number, verdict: string) => {
    const previous = (await Database.selectOneFrom("submissions", "*", { id }))!;

    await storeSubmission({ ...previous, awarded_score: score, verdict } as Submission, true);
};

describe("score recalculation", () => {
    let server: Server;

    const authorization = `Bearer ${generateJwt(adminId, "managed", {})}`;
    const patchCluster = (cluster: bigint, body: object) =>
        request(server)
            .patch(`/api/problem/${sum}/cluster/${cluster}`)
            .set("Authorization", authorization)
            .send(body);
    const remove = (path: string) =>
        request(server).delete(path).set("Authorization", authorization);

    /** What the leaderboard endpoint reports, as scores by problem for each contestant. */
    const leaderboard = async () => {
        const response = await request(server)
            .get(`/api/contest/${contestId}/leaderboard`)
            .set("Authorization", authorization);
        const members = superjson.parse<{ user_id: bigint; score: Record<string, number> }[]>(
            response.body.data
        );

        return [ana, borna, cvita].map(
            (user) => members.find((member) => member.user_id === user)!.score
        );
    };

    beforeAll(async () => {
        await Database.awaitConnection();
        await runPostgresMigrations(Database);

        server = createApp({ rateLimit: false }).listen();
    });

    beforeEach(async () => {
        await cleanUp();

        for (const id of [adminId, ana, borna, cvita]) {
            await Database.insertInto("users", {
                id,
                email: `scoring-${id}@example.com`,
                full_name: `Scoring ${id}`,
                permissions:
                    id === adminId
                        ? grantPermission(EMPTY_PERMISSIONS, AdminPermissions.ADMIN)
                        : EMPTY_PERMISSIONS,
                picture_url: "",
            });

            if (id !== adminId)
                await Database.rawWithParams(
                    `INSERT INTO contest_members (id, contest_id, user_id, contest_permissions)
                     VALUES ($1, $2, $1, 0)`,
                    [id, contestId]
                );
        }

        // a finished contest: an hour long, over for two
        await Database.rawWithParams(
            `INSERT INTO contests (id, public, start_time, duration_seconds, organisation_id,
                                   show_leaderboard_during_contest, require_edu_verification)
             VALUES ($1, true, $2, 3600, 1, true, false)`,
            [contestId, start]
        );

        for (const id of [sum, graph])
            await Database.rawWithParams("INSERT INTO problems (id, contest_id) VALUES ($1, $2)", [
                id,
                contestId,
            ]);

        for (const [id, problem, points, order] of [
            [easy, sum, 40, 0],
            [hard, sum, 60, 1],
            [only, graph, 100, 0],
        ])
            await Database.rawWithParams(
                `INSERT INTO clusters (id, problem_id, awarded_score, order_number, is_sample, status)
                 VALUES ($1, $2, $3, $4, false, 'cached')`,
                [id, problem, points, order]
            );

        await submit(BASE + 101n, ana, sum, during(10), "wrong_answer", [
            [easy, "accepted", 40],
            [hard, "wrong_answer", 0],
        ]);
        // half of the easy cluster's points, from a checker
        await submit(BASE + 102n, ana, sum, during(20), "custom", [
            [easy, "custom", 20],
            [hard, "accepted", 60],
        ]);
        await submit(BASE + 103n, ana, graph, during(30), "accepted", [[only, "accepted", 100]]);
        await submit(BASE + 104n, borna, sum, during(10), "accepted", [
            [easy, "accepted", 40],
            [hard, "accepted", 60],
        ]);
        // solved after the contest, so it must never count
        await submit(BASE + 105n, ana, sum, during(90), "accepted", [
            [easy, "accepted", 40],
            [hard, "accepted", 60],
        ]);
        // the contest was moved after it ran: the score stands, its submission is out of the window
        await submit(BASE + 106n, cvita, sum, during(-90), "accepted", [
            [easy, "accepted", 40],
            [hard, "accepted", 60],
        ]);

        await setScore(ana, sum, 80);
        await setScore(ana, graph, 100);
        await setScore(borna, sum, 100);
        await setScore(cvita, sum, 100);
    });

    afterAll(async () => {
        await cleanUp();
        await new Promise((resolve) => server.close(resolve));
        await Database.shutdown();
    });

    it("drops the points of a deleted problem", async () => {
        await chooseFinal(BASE + 102n, 80, false);

        expect((await remove(`/api/problem/${sum}`)).status).toBe(200);

        expect(await leaderboard()).toEqual([{ [graph.toString()]: 100 }, {}, {}]);
        expect(await finalScore()).toEqual([undefined, undefined]);
    });

    it("applies new cluster points to earlier submissions", async () => {
        expect((await patchCluster(hard, { awarded_score: 30 })).status).toBe(200);

        expect(await submission(BASE + 101n)).toEqual([40, "wrong_answer"]);
        expect(await submission(BASE + 102n)).toEqual([50, "custom"]);
        expect(await submission(BASE + 104n)).toEqual([70, "accepted"]);

        const [anaScore, bornaScore, cvitaScore] = await leaderboard();

        expect(anaScore).toEqual({ [sum.toString()]: 50, [graph.toString()]: 100 });
        expect(bornaScore).toEqual({ [sum.toString()]: 70 });
        expect(cvitaScore).toEqual({ [sum.toString()]: 100 });
    });

    it("keeps partial results in proportion to the points", async () => {
        await patchCluster(easy, { awarded_score: 80 });

        expect(await submission(BASE + 101n)).toEqual([80, "wrong_answer"]);
        expect(await submission(BASE + 102n)).toEqual([100, "custom"]);

        const rows = await Database.rawWithParams<{ awarded_score: number }>(
            "SELECT awarded_score FROM testcase_submissions WHERE id = ANY($1::bigint[])",
            [[(BASE + 102n) * 10n]]
        );

        expect(rows.rows).toEqual([{ awarded_score: 40 }]);
    });

    it("leaves scores alone when only the order of clusters changes", async () => {
        // a score the results don't explain, as some old submissions have
        await Database.update("submissions", { awarded_score: 77 }, { id: BASE + 102n });
        await patchCluster(easy, { awarded_score: 40, order_number: 5 });

        expect(await submission(BASE + 102n)).toEqual([77, "custom"]);
        expect((await leaderboard())[0][sum.toString()]).toBe(80);
    });

    it("takes a deleted cluster out of submissions and the leaderboard", async () => {
        expect((await remove(`/api/problem/${sum}/cluster/${hard}`)).status).toBe(200);

        // everything that is left was accepted
        expect(await submission(BASE + 101n)).toEqual([40, "accepted"]);
        expect(await submission(BASE + 102n)).toEqual([20, "custom"]);

        const [anaScore, bornaScore, cvitaScore] = await leaderboard();

        // the first submission is now the better one
        expect(anaScore[sum.toString()]).toBe(40);
        expect(bornaScore[sum.toString()]).toBe(40);
        expect(cvitaScore[sum.toString()]).toBe(100);
    });

    it("scores a failed evaluation once the cluster that broke it is deleted", async () => {
        const broken = BASE + 107n;
        const unknown = BASE + 108n;

        await submit(
            broken,
            borna,
            sum,
            during(40),
            "evaluation_error",
            [[easy, "accepted", 40]],
            0
        );
        // no result for the easy cluster either
        await submit(unknown, borna, sum, during(41), "evaluation_error", [], 0);
        await remove(`/api/problem/${sum}/cluster/${hard}`);

        expect(await submission(broken)).toEqual([40, "accepted"]);
        expect(await submission(unknown)).toEqual([0, "evaluation_error"]);
    });

    it("moves exam grades nobody has touched and keeps the rest", async () => {
        await chooseFinal(BASE + 102n, 80, false);
        await patchCluster(hard, { awarded_score: 30 });
        expect(await finalScore()).toEqual([50, 50]);

        // the grader disagreed with the automatic score but is not done yet
        await Database.rawWithParams(
            "UPDATE exam_final_submissions SET final_score = 65 WHERE contest_id = $1",
            [contestId]
        );
        await setScore(ana, sum, 65, "exam_score" as never);
        await patchCluster(hard, { awarded_score: 60 });
        expect(await finalScore()).toEqual([65, 65]);
    });

    it("keeps a reviewed exam grade that equals the automatic score", async () => {
        await chooseFinal(BASE + 102n, 80, true);
        await patchCluster(hard, { awarded_score: 30 });

        expect(await finalScore()).toEqual([80, 80]);
    });

    describe("after a rejudge", () => {
        it("lowers the leaderboard to the best remaining submission", async () => {
            await rejudge(BASE + 102n, 10, "wrong_answer");

            expect(await submission(BASE + 102n)).toEqual([10, "wrong_answer"]);
            expect((await leaderboard())[0][sum.toString()]).toBe(40);
        });

        it("raises the leaderboard", async () => {
            await rejudge(BASE + 102n, 100, "accepted");

            expect((await leaderboard())[0][sum.toString()]).toBe(100);
        });

        it("does not take points away when the evaluation itself failed", async () => {
            await rejudge(BASE + 102n, 0, "evaluation_error");

            expect((await leaderboard())[0][sum.toString()]).toBe(80);
        });

        it("ignores submissions made after the contest", async () => {
            await rejudge(BASE + 105n, 100, "accepted");

            expect((await leaderboard())[0][sum.toString()]).toBe(80);
        });
    });

    it("adds a new score only after a running recalculation", async () => {
        const id = BASE + 201n;
        let settled = false;
        let storing = Promise.resolve();

        await Repositories.transaction(async (repositories) => {
            await repositories.problems.lock(graph);
            storing = storeSubmission(
                {
                    id,
                    user_id: borna,
                    problem_id: graph,
                    language: "python",
                    code: "",
                    created_at: during(20),
                    awarded_score: 90,
                    verdict: "custom",
                    time_used_millis: 1,
                    memory_used_megabytes: 1,
                } as Submission,
                false
            ).then(() => {
                settled = true;
            });
            await new Promise((resolve) => setTimeout(resolve, 250));

            // the submission is there for the recalculation to see, its score has to wait
            expect(await submission(id)).toEqual([90, "custom"]);
            expect(settled).toBe(false);
            expect((await leaderboard())[1]).toEqual({ [sum.toString()]: 100 });
        });
        await storing;

        expect((await leaderboard())[1][graph.toString()]).toBe(90);
    });
});
