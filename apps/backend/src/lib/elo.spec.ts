/* eslint-env jest */

import { estimateDifficulty, rateContest, UNRATED } from "./elo";

const newcomers = (...scores: number[]) => scores.map((score) => ({ rating: UNRATED, score }));
const elos = (participants: Parameters<typeof rateContest>[0]) =>
    rateContest(participants).map((rating) => rating.elo);

const winnerGain = (ratedContests: number, participants: number) => {
    const others = newcomers(...Array.from({ length: participants - 1 }, () => 0));
    const winner = { rating: { elo: 1200, rated_contests: ratedContests }, score: 100 };

    return elos([winner, ...others])[0] - 1200;
};

const people = (...solved: boolean[]) => solved.map((it) => ({ elo: 1200, solved: it }));

describe("rateContest", () => {
    it("rates newcomers by their place alone", () => {
        const [first, second, third, fourth] = elos(newcomers(300, 200, 100, 0));

        expect(first).toBeGreaterThan(second);
        expect(second).toBeGreaterThan(1200);
        expect(third).toBeLessThan(1200);
        expect(fourth).toBeLessThan(third);
    });

    it("gives the same rating to people who did the same", () => {
        const [first, second, third, , fifth] = elos(newcomers(100, 50, 50, 20, 50));

        expect(first).toBeGreaterThan(second);
        expect(third).toBe(second);
        expect(fifth).toBe(second);
    });

    it("doesn't depend on the order of the participants", () => {
        const participants = [
            { rating: { elo: 1900, rated_contests: 7 }, score: 80 },
            { rating: { elo: 1200, rated_contests: 0 }, score: 100 },
            { rating: { elo: 900, rated_contests: 2 }, score: 80 },
            { rating: { elo: 1450, rated_contests: 1 }, score: 0 },
        ];

        expect(elos([...participants].reverse()).reverse()).toEqual(elos(participants));
    });

    it("moves people less with every contest and every missing opponent", () => {
        expect(winnerGain(1, 20)).toBeLessThan(winnerGain(0, 20));
        expect(winnerGain(10, 20)).toBeLessThan(winnerGain(1, 20));
        expect(winnerGain(0, 4)).toBeLessThan(winnerGain(0, 20));
    });

    it("counts rated contests and never goes below zero", () => {
        const rating = { elo: 3, rated_contests: 4 };
        const participants = [{ rating, score: 0 }, ...newcomers(10, 20, 30, 40, 50, 60)];
        const [last] = rateContest(participants);

        expect(last.elo).toBeGreaterThanOrEqual(0);
        expect(last.rated_contests).toBe(5);
    });

    // calculated by the script that was used to choose this formula
    it("matches the numbers of the evaluated system", () => {
        const participants = [
            [1900, 7, 80],
            [1200, 0, 100],
            [900, 2, 80],
            [1450, 1, 0],
            [1200, 0, 80],
            [2300, 12, 95],
        ].map(([elo, rated_contests, score]) => ({ rating: { elo, rated_contests }, score }));

        expect(elos(participants)).toEqual([1850, 1579, 973, 1313, 1226, 2274]);
        expect(elos(newcomers(300, 200, 100, 0))).toEqual([1335, 1234, 1170, 1110]);
    });
});

describe("estimateDifficulty", () => {
    it("is the rating of the participants when half of them solve the problem", () => {
        expect(estimateDifficulty(people(true, false, false, true))).toBeCloseTo(1200, 0);
    });

    it("rises when fewer people solve it, up to a bit above the best participant", () => {
        const some = estimateDifficulty(people(true, false, false, false));

        expect(some).toBeGreaterThan(1500);
        expect(estimateDifficulty(people(false, false, false, false))).toBe(1600);
        expect(some).toBeLessThan(1600);
    });

    it("falls when almost everybody solves it", () => {
        expect(estimateDifficulty(people(true, true, true, false))).toBeLessThan(900);
        expect(estimateDifficulty(people(true, true, true, true))).toBeCloseTo(400, 0);
    });
});
