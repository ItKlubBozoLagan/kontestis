/* eslint-env jest */

import { ContestMemberPermissions, Submission } from "@kontestis/models";
import { EMPTY_PERMISSIONS, grantPermission } from "permissio";

import { Database } from "../database/Database";
import { runPostgresMigrations } from "../database/postgres/runMigrations";
import { updateContestMemberScore } from "../lib/evaluation";
import { Repositories } from "../repositories/Repositories";
import { recalculateRatings, updateRatings } from "./eloTask";

const BASE = 900_000_000_000_002_000n;
const HOUR = 60 * 60 * 1000;

const organisationId = BASE;
const [ana, borna, cvita, dino, ema, fran] = [1n, 2n, 3n, 4n, 5n, 6n].map((it) => BASE + it);
const everybody = [ana, borna, cvita, dino, ema, fran];
const [first, second] = [BASE + 100n, BASE + 200n];

const [contestant, organiser] = [ContestMemberPermissions.VIEW, ContestMemberPermissions.ADMIN].map(
    (permission) => grantPermission(EMPTY_PERMISSIONS, permission)
);

const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR);

// a contest has two problems worth 100 points: contest id + 1 and + 2
const easyOf = (contest: bigint) => contest + 1n;
const hardOf = (contest: bigint) => contest + 2n;

type Results = [user: bigint, easy?: number, hard?: number][];

const join = async (contest: bigint, user: bigint, permissions = contestant) =>
    Repositories.contest_members.insert({
        id: user + contest - BASE,
        contest_id: contest,
        user_id: user,
        contest_permissions: permissions,
    });

const hold = async (contest: bigint, start: Date, results: Results, official = true) => {
    await Repositories.contests.insert({
        id: contest,
        organisation_id: organisationId,
        name: `Contest ${contest}`,
        start_time: start,
        duration_seconds: 3600,
        official,
    });

    for (const problem of [easyOf(contest), hardOf(contest)]) {
        await Repositories.problems.insert({ id: problem, contest_id: contest, title: "Problem" });
        await Repositories.clusters.insert({
            id: problem,
            problem_id: problem,
            awarded_score: 100,
        });
    }

    for (const [user, easy, hard] of results) {
        await join(contest, user);

        const member = { id: user + contest - BASE, contest_id: contest, user_id: user };

        if (easy !== undefined)
            await Repositories.contest_members.setScore(member, "score", easyOf(contest), easy);

        if (hard !== undefined)
            await Repositories.contest_members.setScore(member, "score", hardOf(contest), hard);
    }
};

const setScore = (contest: bigint, user: bigint, problem: bigint, score: number) =>
    Repositories.contest_members.setScore(
        { id: user + contest - BASE, contest_id: contest, user_id: user },
        "score",
        problem,
        score
    );

const ratings = async () => {
    const members = await Repositories.organisation_members.select(
        ["user_id", "elo", "rated_contests"],
        { organisation_id: organisationId }
    );

    return new Map(members.map((it) => [it.user_id, [it.elo, it.rated_contests]]));
};

const tags = async (problem: bigint) => {
    const row = await Repositories.problems.selectOne(["tags"], { id: problem });

    return row?.tags;
};

const isApplied = async (contest: bigint) => {
    const row = await Repositories.contests.selectOne(["ratings_applied"], { id: contest });

    return row?.ratings_applied;
};

const needsRating = async () => {
    const pending = await Repositories.contests.selectOrganisationsToRate();

    return pending.includes(organisationId);
};

// what the settings of a contest do when its date changes
const move = async (contest: bigint, start: Date) => {
    await Repositories.contests.freezeResults(contest, start);
    await Repositories.contests.update({ start_time: start }, { id: contest });
    await Repositories.contests.resultsChanged(contest);
};

const cleanUp = async () => {
    const range = [BASE, BASE + 999n];

    await Database.rawWithParams(
        "DELETE FROM elo_history WHERE contest_id BETWEEN $1 AND $2",
        range
    );
    await Database.rawWithParams(
        "DELETE FROM contest_members WHERE contest_id BETWEEN $1 AND $2",
        range
    );

    for (const table of [
        "organisation_members",
        "submissions",
        "clusters",
        "problems",
        "contests",
        "organisations",
    ])
        await Database.rawWithParams(`DELETE FROM ${table} WHERE id BETWEEN $1 AND $2`, range);
};

const standard: Results = [
    [ana, 100, 100],
    [borna, 100, 40],
    [cvita, undefined, 100],
    [dino, 0],
];

describe("rating task", () => {
    beforeAll(async () => {
        await Database.awaitConnection();
        await runPostgresMigrations(Database);
    });

    beforeEach(async () => {
        await cleanUp();
        await Repositories.organisations.insert({
            id: organisationId,
            name: "Ratings",
            owner: ana,
        });

        for (const user of everybody)
            await Repositories.organisation_members.insert({
                id: user,
                user_id: user,
                organisation_id: organisationId,
                elo: 1200,
                rated_contests: 0,
                permissions: 0n,
            });
    });

    afterAll(async () => {
        await cleanUp();
        await Database.shutdown();
    });

    it("rates the people who submitted something, and nobody else", async () => {
        await hold(first, hoursAgo(5), [...standard, [ema]]);
        await join(first, fran, organiser);
        await setScore(first, fran, easyOf(first), 100);
        await updateRatings();

        // the same numbers as four newcomers who finish in this order
        expect(await ratings()).toEqual(
            new Map([
                [ana, [1335, 1]],
                [borna, [1234, 1]],
                [cvita, [1170, 1]],
                [dino, [1110, 1]],
                [ema, [1200, 0]],
                [fran, [1200, 0]],
            ])
        );
        expect(await needsRating()).toBe(false);
    });

    it("counts a submission without a stored score", async () => {
        await hold(first, hoursAgo(5), [...standard.slice(0, 3), [dino]]);
        await Repositories.submissions.insert({
            id: BASE + 300n,
            user_id: dino,
            problem_id: easyOf(first),
            created_at: hoursAgo(4.5),
        } as Partial<Submission>);
        await updateRatings();

        expect((await ratings()).get(dino)).toEqual([1110, 1]);
    });

    it("skips contests with fewer than four contestants, but only once", async () => {
        await hold(first, hoursAgo(5), standard.slice(0, 3));
        expect(await needsRating()).toBe(true);
        await updateRatings();

        expect((await ratings()).get(ana)).toEqual([1200, 0]);
        expect(await tags(easyOf(first))).toEqual([]);
        expect(await isApplied(first)).toBe(true);
        expect(await needsRating()).toBe(false);
    });

    it("leaves out unofficial, running and future contests", async () => {
        await hold(first, hoursAgo(5), standard, false);
        await hold(second, hoursAgo(0.5), standard);

        expect(await needsRating()).toBe(false);
    });

    it("matches points to the right problem in the difficulty", async () => {
        // one solves only the hard problem, which used to be taken for the first one
        await hold(first, hoursAgo(5), [
            [ana, undefined, 100],
            [borna, 20],
            [cvita, 0, 0],
            [dino, 30],
        ]);
        await Repositories.problems.update(
            { tags: ["graphs", "*900"] },
            { id: hardOf(first), contest_id: first }
        );
        await updateRatings();

        expect(await tags(easyOf(first))).toEqual(["*1600"]);
        expect(await tags(hardOf(first))).toEqual(["*1600", "graphs"]);
    });

    it("rates contests in the order they were held", async () => {
        await hold(first, hoursAgo(5), standard);
        await hold(second, hoursAgo(9), [
            [dino, 100, 100],
            [ema, 100],
            [ana, 50],
            [borna, 0],
        ]);
        await updateRatings();

        const inOneRun = await ratings();

        await Repositories.contests.update({ ratings_applied: false }, { id: first });
        await Repositories.contests.update({ ratings_applied: false }, { id: second });
        await updateRatings();

        expect(await ratings()).toEqual(inOneRun);
        expect(inOneRun.get(ana)?.[1]).toBe(2);
        expect(
            await Repositories.organisation_members.selectEloHistory(organisationId, ana)
        ).toMatchObject([{ elo: 1170 }, { elo: inOneRun.get(ana)?.[0] }]);
    });

    it("follows results that change later", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();

        await setScore(first, dino, easyOf(first), 100);
        await setScore(first, dino, hardOf(first), 100);
        await setScore(first, ana, hardOf(first), 10);
        await Repositories.contests.resultsChanged(first);
        expect(await needsRating()).toBe(true);
        await updateRatings();

        const changed = await ratings();

        expect(changed.get(dino)?.[0]).toBe(1335);
        expect(changed.get(ana)?.[0]).toBeLessThan(1200);
        expect(changed.get(dino)?.[1]).toBe(1);
    });

    it("includes a submission that is evaluated after the contest was rated", async () => {
        await hold(first, hoursAgo(5), [...standard, [ema]]);
        await updateRatings();
        await updateContestMemberScore(easyOf(first), ema, hoursAgo(4.5), 100);
        await updateRatings();

        expect((await ratings()).get(ema)?.[1]).toBe(1);
    });

    it("takes out a contest that isn't official any more or was extended", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();
        await Repositories.contests.update(
            { official: false, ratings_applied: false },
            { id: first }
        );
        await updateRatings();
        expect((await ratings()).get(ana)).toEqual([1200, 0]);
        expect(await needsRating()).toBe(false);

        await Repositories.contests.update({ official: true }, { id: first });
        await updateRatings();
        expect((await ratings()).get(ana)).toEqual([1335, 1]);

        await Repositories.contests.update({ duration_seconds: 10 * 3600 }, { id: first });
        await Repositories.contests.resultsChanged(first);
        await updateRatings();
        expect((await ratings()).get(ana)).toEqual([1200, 0]);
        expect(await needsRating()).toBe(false);
    });

    it("keeps the results of a contest that is moved for practice", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();

        const before = await ratings();

        await move(first, hoursAgo(0.5));
        await updateContestMemberScore(hardOf(first), dino, new Date(), 100);
        await updateContestMemberScore(easyOf(first), dino, new Date(), 100);
        expect(await needsRating()).toBe(false);

        await hold(second, hoursAgo(3), standard);
        await updateRatings();

        const history = await Repositories.organisation_members.selectEloHistory(
            organisationId,
            dino
        );

        expect(history.map((it) => it.elo)[0]).toBe(before.get(dino)?.[0]);
        expect(history).toHaveLength(2);
    });

    it("keeps them when a result changes during the move or the contest moves back", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();

        const before = await ratings();

        await move(first, hoursAgo(0.5));
        await Repositories.contests.update({ ratings_applied: false }, { id: first });
        await setScore(first, dino, easyOf(first), 100);
        await setScore(first, dino, hardOf(first), 100);
        await updateRatings();
        expect(await ratings()).toEqual(before);
        expect(await isApplied(first)).toBe(true);

        await move(first, hoursAgo(5));
        await updateRatings();
        expect(await ratings()).toEqual(before);
    });

    it("rates a contest again when its date is corrected to an earlier one", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();
        await move(first, hoursAgo(30));
        expect(await needsRating()).toBe(true);
        await updateRatings();

        const [entry] = await Repositories.organisation_members.selectEloHistory(
            organisationId,
            ana
        );

        expect(entry.time.getTime()).toBeLessThan(hoursAgo(28).getTime());
    });

    it("gives the rating back to somebody who joins the organisation again", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();
        await Repositories.organisation_members.delete("*", { id: ana });
        expect(await needsRating()).toBe(false);

        await Repositories.organisation_members.insert({
            id: ana,
            user_id: ana,
            organisation_id: organisationId,
            elo: 1200,
            rated_contests: 0,
            permissions: 0n,
        });
        await updateRatings();

        expect((await ratings()).get(ana)).toEqual([1335, 1]);
        expect(await needsRating()).toBe(false);
    });

    it("keeps people who left the organisation as opponents", async () => {
        await hold(first, hoursAgo(5), standard);
        await updateRatings();
        await Repositories.organisation_members.delete("*", { id: borna });
        await recalculateRatings(organisationId);

        expect((await ratings()).get(ana)).toEqual([1335, 1]);
    });

    it("survives two calculations at the same time", async () => {
        await hold(first, hoursAgo(5), standard);
        await Promise.all([recalculateRatings(organisationId), recalculateRatings(organisationId)]);

        expect((await ratings()).get(ana)).toEqual([1335, 1]);
    });
});
