/* eslint-env jest */
/* eslint-disable sonarjs/no-duplicate-string */

import { Server } from "node:http";

import {
    AdminPermissions,
    ContestMemberPermissions,
    OrganisationPermissions,
} from "@kontestis/models";
import { EMPTY_PERMISSIONS, grantPermission } from "permissio";
import { DEFAULT_EPOCH } from "sunflake";
import superjson from "superjson";
import request from "supertest";

import { createApp } from "../app";
import { Database } from "../database/Database";
import { runPostgresMigrations } from "../database/postgres/runMigrations";
import { generateJwt } from "../lib/auth";
import { Repositories } from "../repositories/Repositories";
import { recalculateRatings } from "../tasks/eloTask";

type Method = "get" | "post" | "patch" | "delete";
type RouteCase = [Method, string];

const routes: RouteCase[] = [
    ["post", "/api/auth/google-login"],
    ["get", "/api/auth/info"],
    ["get", "/api/auth/info/1"],
    ["get", "/api/auth/"],
    ["get", "/api/auth/users?search=a&limit=5&offset=0&sort=name"],
    ["patch", "/api/auth/1"],
    ["get", "/api/auth/aai-edu/url"],
    ["post", "/api/auth/aai-edu/token"],
    ["post", "/api/auth/managed/login"],
    ["post", "/api/auth/managed/register"],
    ["get", "/api/auth/managed/confirm/1/code"],
    ["post", "/api/auth/temporary/login"],
    ["post", "/api/auth/temporary/bulk-create"],
    ["get", "/api/organisation/"],
    ["get", "/api/organisation/overview"],
    ["get", "/api/organisation/members/self"],
    ["get", "/api/organisation/1"],
    ["post", "/api/organisation/"],
    ["patch", "/api/organisation/1"],
    ["get", "/api/organisation/1/member/"],
    ["get", "/api/organisation/1/member/1"],
    ["post", "/api/organisation/1/member/"],
    ["patch", "/api/organisation/1/member/1"],
    ["delete", "/api/organisation/1/member/1"],
    ["post", "/api/contest/1/copy"],
    ["post", "/api/contest/"],
    ["post", "/api/contest/join"],
    ["patch", "/api/contest/1/join"],
    ["patch", "/api/contest/1"],
    ["get", "/api/contest/"],
    ["get", "/api/contest/all"],
    ["get", "/api/contest/1/export/1"],
    ["get", "/api/contest/members/self"],
    ["get", "/api/contest/1/leaderboard"],
    ["get", "/api/contest/1"],
    ["post", "/api/contest/1/members/register"],
    ["get", "/api/contest/1/members/"],
    ["get", "/api/contest/1/members/1"],
    ["patch", "/api/contest/1/members/1"],
    ["delete", "/api/contest/1/members/1"],
    ["get", "/api/contest/1/grade/"],
    ["post", "/api/contest/1/grade/"],
    ["patch", "/api/contest/1/grade/1"],
    ["delete", "/api/contest/1/grade/1"],
    ["post", "/api/contest/1/announcement/"],
    ["get", "/api/contest/1/announcement/"],
    ["post", "/api/contest/1/question/"],
    ["get", "/api/contest/1/question/"],
    ["get", "/api/contest/1/question/1/messages"],
    ["post", "/api/contest/1/question/1/messages"],
    ["post", "/api/problem/1"],
    ["delete", "/api/problem/1"],
    ["patch", "/api/problem/1"],
    ["get", "/api/problem/?contest_id=1"],
    ["get", "/api/problem/summaries"],
    ["get", "/api/problem/scores"],
    ["get", "/api/problem/score/1"],
    ["get", "/api/problem/1"],
    ["get", "/api/problem/1/cluster/"],
    ["post", "/api/problem/1/cluster/"],
    ["get", "/api/problem/1/cluster/1"],
    ["post", "/api/problem/1/cluster/1/cache/drop"],
    ["post", "/api/problem/1/cluster/1/cache/regenerate"],
    ["patch", "/api/problem/1/cluster/1"],
    ["delete", "/api/problem/1/cluster/1"],
    ["post", "/api/problem/1/cluster/1/testcase/with-generator"],
    ["post", "/api/problem/1/cluster/1/testcase/"],
    ["get", "/api/problem/1/cluster/1/testcase/"],
    ["get", "/api/problem/1/cluster/1/testcase/1"],
    ["patch", "/api/problem/1/cluster/1/testcase/1"],
    ["get", "/api/problem/1/cluster/1/testcase/1/input"],
    ["get", "/api/problem/1/cluster/1/testcase/1/output"],
    ["post", "/api/problem/1/cluster/1/testcase/1/input"],
    ["delete", "/api/problem/1/cluster/1/testcase/1"],
    ["get", "/api/problem/1/cluster/1/testcase/1/file/input"],
    ["get", "/api/problem/1/generator/"],
    ["post", "/api/problem/1/generator/"],
    ["get", "/api/problem/1/generator/1"],
    ["patch", "/api/problem/1/generator/1"],
    ["delete", "/api/problem/1/generator/1"],
    ["post", "/api/submission/1"],
    ["post", "/api/submission/reevaluate/1"],
    ["get", "/api/submission/?user_id=1"],
    ["get", "/api/submission/by-problem-all/1"],
    ["post", "/api/submission/final/1"],
    ["patch", "/api/submission/final/1"],
    ["get", "/api/submission/final/contest/1"],
    ["get", "/api/submission/final/1"],
    ["get", "/api/submission/final/?user_id=1&contest_id=1"],
    ["get", "/api/submission/by-problem/1"],
    ["get", "/api/submission/1"],
    ["get", "/api/submission/1/details"],
    ["get", "/api/submission/cluster/1"],
    ["get", "/api/submission/testcase/1"],
    ["get", "/api/submission/files/1/1"],
    ["get", "/api/submission/files/1/1/1/input"],
    ["get", "/api/stats/elo?range=30d"],
    ["get", "/api/stats/submissions?accepted=false"],
    ["get", "/api/stats/admin/logins?range=30d"],
    ["get", "/api/stats/admin/activity?range=30d"],
    ["get", "/api/stats/admin/metrics/"],
    ["get", "/api/stats/overview"],
    ["get", "/api/notifications/"],
    ["post", "/api/notifications/sendMail"],
    ["get", "/api/notifications/mail/modify/not-a-code/all/"],
    ["post", "/api/notifications/read"],
    ["post", "/api/notifications/alert"],
];

// snowflakes carry the only precise submission time
const snowflakeAt = (time: number) => ((BigInt(time) - DEFAULT_EPOCH) << 22n) | (1n << 12n);

const bearer = (userId: bigint) => `Bearer ${generateJwt(userId, "managed", {})}`;

describe("HTTP route contract matrix", () => {
    const app = createApp({ rateLimit: false });
    let server: Server;

    beforeAll(async () => {
        await Database.awaitConnection();
        await runPostgresMigrations(Database);

        server = app.listen();
    });
    afterAll(async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
        await Database.shutdown();
    });

    it("returns the requested user and rejects a missing user for an administrator", async () => {
        const adminId = 900_000_000_000_000_001n;
        const targetId = 900_000_000_000_000_002n;

        try {
            await Database.insertInto("users", {
                id: adminId,
                email: "pr132-admin@example.com",
                full_name: "Test Administrator",
                permissions: grantPermission(EMPTY_PERMISSIONS, AdminPermissions.VIEW_USER),
                picture_url: "",
            });
            await Database.insertInto("users", {
                id: targetId,
                email: "pr132-target@example.com",
                full_name: "Requested User",
                permissions: EMPTY_PERMISSIONS,
                picture_url: "",
            });

            const authorization = `Bearer ${generateJwt(adminId, "managed", {})}`;
            const found = await request(server)
                .get(`/api/auth/info/${targetId}`)
                .set("Authorization", authorization);

            expect(found.status).toBe(200);
            expect(superjson.parse(found.body.data)).toMatchObject({
                id: targetId,
                full_name: "Requested User",
            });

            const missing = await request(server)
                .get("/api/auth/info/900000000000000003")
                .set("Authorization", authorization);

            expect(missing.status).toBe(404);
        } finally {
            await Database.deleteFrom("users", "*", { id: adminId });
            await Database.deleteFrom("users", "*", { id: targetId });
        }
    });

    it("searches and paginates users for an administrator", async () => {
        const adminId = 900_000_000_000_000_011n;
        const userIds = [900_000_000_000_000_012n, 900_000_000_000_000_013n];

        try {
            await Database.insertInto("users", {
                id: adminId,
                email: "pr-web-admin@example.com",
                full_name: "Web Search Administrator",
                permissions: grantPermission(EMPTY_PERMISSIONS, AdminPermissions.VIEW_USER),
                picture_url: "",
            });

            for (const [index, id] of userIds.entries())
                await Database.insertInto("users", {
                    id,
                    email: `pr-web-zz-search-${index}@example.com`,
                    full_name: `Zz Web Search ${index}`,
                    permissions: EMPTY_PERMISSIONS,
                    picture_url: "",
                });

            const authorization = `Bearer ${generateJwt(adminId, "managed", {})}`;
            const firstPage = await request(server)
                .get("/api/auth/users?search=pr-web-zz-search&limit=1&offset=0&sort=email")
                .set("Authorization", authorization);

            expect(firstPage.status).toBe(200);

            const parsed = superjson.parse<{ items: { id: bigint }[]; total: number }>(
                firstPage.body.data
            );

            expect(parsed.total).toBe(2);
            expect(parsed.items.map((it) => it.id)).toEqual([userIds[0]]);

            const forbidden = await request(server)
                .get("/api/auth/users")
                .set("Authorization", `Bearer ${generateJwt(userIds[0], "managed", {})}`);

            expect(forbidden.status).toBe(403);
        } finally {
            for (const id of [adminId, ...userIds]) await Database.deleteFrom("users", "*", { id });
        }
    });

    it("reports each member's best submission times within the contest", async () => {
        const contestId = 900_000_000_000_000_021n;
        const problemId = 900_000_000_000_000_022n;
        const userIds = [900_000_000_000_000_023n, 900_000_000_000_000_024n];
        const startTime = new Date(Date.now() - 2 * 60 * 60 * 1000);
        const durationSeconds = 60 * 60;
        const minute = 60 * 1000;
        const submissionTimes = [
            startTime.getTime() - minute,
            startTime.getTime() + 10 * minute,
            startTime.getTime() + 20 * minute,
            startTime.getTime() + 40 * minute,
            startTime.getTime() + 70 * minute,
        ];
        // the best in-contest score (70) is first reached by the third submission
        const submissionScores = [100, 30, 70, 70, 100];

        try {
            for (const [index, id] of userIds.entries()) {
                await Database.insertInto("users", {
                    id,
                    email: `leaderboard-${index}@example.com`,
                    full_name: `Leaderboard User ${index}`,
                    permissions: EMPTY_PERMISSIONS,
                    picture_url: "",
                });
                await Database.rawWithParams(
                    `INSERT INTO contest_members (id, contest_id, user_id, contest_permissions)
                     VALUES ($1, $2, $1, 0)`,
                    [id, contestId]
                );
            }

            await Database.rawWithParams(
                `INSERT INTO contests (id, public, start_time, duration_seconds, organisation_id,
                                       show_leaderboard_during_contest, require_edu_verification)
                 VALUES ($1, true, $2, $3, 1, true, false)`,
                [contestId, startTime, durationSeconds]
            );
            await Database.rawWithParams("INSERT INTO problems (id, contest_id) VALUES ($1, $2)", [
                problemId,
                contestId,
            ]);

            for (const [index, time] of submissionTimes.entries()) {
                await Database.rawWithParams(
                    `INSERT INTO submissions (id, problem_id, user_id, awarded_score)
                     VALUES ($1, $2, $3, $4)`,
                    [snowflakeAt(time), problemId, userIds[0], submissionScores[index]]
                );
            }

            const response = await request(server)
                .get(`/api/contest/${contestId}/leaderboard`)
                .set("Authorization", `Bearer ${generateJwt(userIds[0], "managed", {})}`);

            expect(response.status).toBe(200);

            const members = superjson.parse<
                {
                    user_id: bigint;
                    best_submission_at: Record<string, Date>;
                    score_reached_at?: Date;
                }[]
            >(response.body.data);
            const [submitter, idle] = userIds.map(
                (userId) => members.find((member) => member.user_id === userId)!
            );

            expect(members).toHaveLength(2);
            expect(submitter.best_submission_at).toEqual({
                [problemId.toString()]: new Date(submissionTimes[2]),
            });
            expect(submitter.score_reached_at).toEqual(new Date(submissionTimes[2]));
            expect(idle.best_submission_at).toEqual({});
            expect(idle.score_reached_at).toBeUndefined();
        } finally {
            await Database.rawWithParams("DELETE FROM submissions WHERE problem_id = $1", [
                problemId,
            ]);
            await Database.deleteFrom("problems", "*", { id: problemId });
            await Database.rawWithParams("DELETE FROM contest_members WHERE contest_id = $1", [
                contestId,
            ]);
            await Database.deleteFrom("contests", "*", { id: contestId });

            for (const id of userIds) await Database.deleteFrom("users", "*", { id });
        }
    });

    it("lets organisers hide ranks on the leaderboard", async () => {
        const contestId = 900_000_000_000_000_041n;
        const adminId = 900_000_000_000_000_042n;
        const contestantId = 900_000_000_000_000_043n;
        const contestantOnLeaderboard = async (viewer: bigint) => {
            const response = await request(server)
                .get(`/api/contest/${contestId}/leaderboard`)
                .set("Authorization", bearer(viewer));

            return superjson
                .parse<{ user_id: bigint; elo?: number }[]>(response.body.data)
                .find((member) => member.user_id === contestantId)!;
        };
        const save = async (settings: object) => {
            const response = await request(server)
                .patch(`/api/contest/${contestId}`)
                .set("Authorization", bearer(adminId))
                .send({
                    name: "Ranks",
                    start_time_millis: Date.now() - 60 * 60 * 1000,
                    duration_seconds: 2 * 60 * 60,
                    show_leaderboard: true,
                    public: true,
                    official: false,
                    exam: false,
                    ...settings,
                });

            expect(response.status).toBe(200);
        };

        try {
            for (const id of [adminId, contestantId])
                await Database.insertInto("users", {
                    id,
                    email: `ranks-${id}@example.com`,
                    full_name: `Ranks ${id}`,
                    permissions:
                        id === adminId
                            ? grantPermission(EMPTY_PERMISSIONS, AdminPermissions.ADMIN)
                            : EMPTY_PERMISSIONS,
                    picture_url: "",
                });

            // inserted without the setting, like every contest from before it existed
            await Database.rawWithParams(
                `INSERT INTO contests (id, name, public, official, start_time, duration_seconds,
                                       organisation_id, show_leaderboard_during_contest,
                                       require_edu_verification)
                 VALUES ($1, 'Ranks', true, false, now() - interval '1 hour', 7200, 1, true, false)`,
                [contestId]
            );
            await Database.rawWithParams(
                `INSERT INTO contest_members (id, contest_id, user_id, contest_permissions)
                 VALUES ($1, $2, $1, 0)`,
                [contestantId, contestId]
            );

            // unrated until the first rated contest
            expect(await contestantOnLeaderboard(contestantId)).not.toHaveProperty("elo");

            await Database.insertInto("organisation_members", {
                id: contestantId,
                user_id: contestantId,
                organisation_id: 1n,
                elo: 1337,
                rated_contests: 1,
                permissions: 0n,
            });
            expect(await contestantOnLeaderboard(contestantId)).toHaveProperty("elo", 1337);

            await save({ show_ranks: false });
            expect(await contestantOnLeaderboard(contestantId)).not.toHaveProperty("elo");
            // staff still need ratings, e.g. on the participants page
            expect(await contestantOnLeaderboard(adminId)).toHaveProperty("elo", 1337);

            // the legacy frontend doesn't know the setting and must not reset it
            await save({});
            expect(await contestantOnLeaderboard(contestantId)).not.toHaveProperty("elo");

            await save({ show_ranks: true });
            expect(await contestantOnLeaderboard(contestantId)).toHaveProperty("elo", 1337);
        } finally {
            await Database.rawWithParams("DELETE FROM contest_members WHERE contest_id = $1", [
                contestId,
            ]);
            await Database.rawWithParams("DELETE FROM organisation_members WHERE id = $1", [
                contestantId,
            ]);
            await Database.deleteFrom("contests", "*", { id: contestId });

            for (const id of [adminId, contestantId])
                await Database.deleteFrom("users", "*", { id });
        }
    });

    it("creates a contest with the chosen leaderboard settings", async () => {
        const adminId = 900_000_000_000_000_051n;
        let contestId: bigint | undefined;

        try {
            await Database.insertInto("users", {
                id: adminId,
                email: "create-contest@example.com",
                full_name: "Create Contest",
                permissions: grantPermission(EMPTY_PERMISSIONS, AdminPermissions.ADMIN),
                picture_url: "",
            });

            const response = await request(server)
                .post("/api/contest")
                .set("Authorization", `Bearer ${generateJwt(adminId, "managed", {})}`)
                .send({
                    name: "Quiet contest",
                    start_time_millis: Date.now() + 60 * 60 * 1000,
                    duration_seconds: 2 * 60 * 60,
                    show_leaderboard: false,
                    show_ranks: false,
                    public: false,
                    official: false,
                    exam: false,
                });

            expect(response.status).toBe(200);
            contestId = superjson.parse<{ id: bigint }>(response.body.data).id;

            expect(await Database.selectOneFrom("contests", "*", { id: contestId })).toMatchObject({
                show_leaderboard_during_contest: false,
                show_ranks_on_leaderboard: false,
            });
        } finally {
            if (contestId) {
                await Database.deleteFrom("contest_members", "*", { contest_id: contestId });
                await Database.deleteFrom("contests", "*", { id: contestId });
            }

            await Database.deleteFrom("notifications", "*", { recipient: adminId });
            await Database.deleteFrom("users", "*", { id: adminId });
        }
    });

    it("keeps the ratings when a rated contest is moved, and rates only official copies", async () => {
        const base = 900_000_000_000_000_060n;
        const [organisationId, contestId, problemId] = [base, base + 1n, base + 2n];
        const people = [3n, 4n, 5n, 6n].map((it) => base + it);
        const [adminId, organiserId] = [base + 7n, base + 8n];
        const copies: bigint[] = [];

        const ratings = async () => {
            const { rows } = await Database.rawWithParams<{ elo: number }>(
                `SELECT elo FROM organisation_members
                 WHERE organisation_id = $1 AND rated_contests = 1 ORDER BY user_id`,
                [organisationId]
            );

            return rows.map((row) => row.elo);
        };
        const copy = async (userId: bigint) => {
            const response = await request(server)
                .post(`/api/contest/${contestId}/copy`)
                .set("Authorization", bearer(userId))
                .send({ organisation_id: organisationId.toString() });

            expect(response.status).toBe(200);

            const { id, official } = superjson.parse<{ id: bigint; official: boolean }>(
                response.body.data
            );

            copies.push(id);

            return official;
        };

        try {
            await Database.insertInto("organisations", {
                id: organisationId,
                name: "Moved contest",
                owner: adminId,
            });

            for (const id of [...people, adminId, organiserId]) {
                await Database.insertInto("users", {
                    id,
                    email: `moved-${id}@example.com`,
                    full_name: `Moved ${id}`,
                    permissions:
                        id === adminId
                            ? grantPermission(EMPTY_PERMISSIONS, AdminPermissions.ADMIN)
                            : EMPTY_PERMISSIONS,
                    picture_url: "",
                });
                await Database.insertInto("organisation_members", {
                    id,
                    user_id: id,
                    organisation_id: organisationId,
                    elo: 1200,
                    rated_contests: 0,
                    permissions: grantPermission(EMPTY_PERMISSIONS, OrganisationPermissions.VIEW),
                });
            }

            // over, and with results that aren't in the ratings yet
            await Database.rawWithParams(
                `INSERT INTO contests (id, name, public, official, start_time, duration_seconds,
                                       organisation_id, show_leaderboard_during_contest,
                                       require_edu_verification)
                 VALUES ($1, 'Moved', true, true, now() - interval '5 hours', 3600, $2, true, false)`,
                [contestId, organisationId]
            );
            await Database.insertInto("problems", {
                id: problemId,
                contest_id: contestId,
                title: "Problem",
            });

            for (const [index, id] of [...people, organiserId].entries()) {
                const permission =
                    id === organiserId
                        ? ContestMemberPermissions.ADMIN
                        : ContestMemberPermissions.VIEW;

                await Database.insertInto("contest_members", {
                    id,
                    contest_id: contestId,
                    user_id: id,
                    contest_permissions: grantPermission(EMPTY_PERMISSIONS, permission),
                });
                await Repositories.contest_members.setScore(
                    { id, contest_id: contestId, user_id: id },
                    "score",
                    problemId,
                    index * 10
                );
            }

            const response = await request(server)
                .patch(`/api/contest/${contestId}`)
                .set("Authorization", bearer(organiserId))
                .send({
                    name: "Moved",
                    start_time_millis: Date.now() + 60 * 60 * 1000,
                    duration_seconds: 7 * 24 * 60 * 60,
                    show_leaderboard: true,
                    public: true,
                    official: true,
                    exam: false,
                });

            expect(response.status).toBe(200);

            const rated = await ratings();

            expect(rated).toEqual([1110, 1170, 1234, 1335]);
            await recalculateRatings(organisationId);
            expect(await ratings()).toEqual(rated);

            expect(await copy(organiserId)).toBe(false);
            expect(await copy(adminId)).toBe(true);
        } finally {
            const contests = [contestId, ...copies];

            for (const table of ["elo_history", "contest_members", "problems"])
                await Database.rawWithParams(
                    `DELETE FROM ${table} WHERE contest_id = ANY($1::bigint[])`,
                    [contests]
                );

            await Database.rawWithParams("DELETE FROM contests WHERE id = ANY($1::bigint[])", [
                contests,
            ]);
            await Database.rawWithParams(
                "DELETE FROM organisation_members WHERE organisation_id = $1",
                [organisationId]
            );
            await Database.deleteFrom("organisations", "*", { id: organisationId });

            for (const id of [...people, adminId, organiserId]) {
                await Database.deleteFrom("notifications", "*", { recipient: id });
                await Database.deleteFrom("users", "*", { id });
            }
        }
    });

    it("covers every registered backend route", () => {
        expect(routes).toHaveLength(107);
    });

    it.each(routes)("%s %s is reachable without an internal error", async (method, path) => {
        const response = await (request(server)[method](path) as request.Test).send({});

        expect(response.status).toBeLessThan(500);
        expect(response.headers["content-type"] ?? "").toMatch(/json|text|octet-stream/);
    });
});
