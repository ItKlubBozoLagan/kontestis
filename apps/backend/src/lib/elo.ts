import { DEFAULT_ELO } from "@kontestis/models";

/** Somebody rated this much higher than their opponent beats them ten times out of eleven. */
const SCALE = 800;
const MAX_ELO = 10_000;
const MIN_DIFFICULTY = 400;

/** With fewer people than this, a contest says too little to change anybody's rating. */
export const MIN_RATED_PARTICIPANTS = 4;

export type Rating = { elo: number; rated_contests: number };

export const UNRATED: Rating = { elo: DEFAULT_ELO, rated_contests: 0 };

const winProbability = (elo: number, opponent: number) =>
    1 / (1 + 10 ** ((opponent - elo) / SCALE));

const expectedPlace = (elo: number, opponents: number[]) =>
    opponents.reduce((place, opponent) => place + winProbability(opponent, elo), 1);

/** The point where a function that only falls reaches the target. */
const solve = (
    valueAt: (point: number) => number,
    target: number,
    [low, high]: [low: number, high: number]
) => {
    while (high - low > 0.5) {
        const middle = (low + high) / 2;

        if (valueAt(middle) > target) low = middle;
        else high = middle;
    }

    return high;
};

/**
 * How much of the way to their performance somebody moves: newcomers all of it, regulars less than
 * a third, and everybody less in a small contest.
 */
const stepSize = (ratedContests: number, participants: number) =>
    (0.3 + 0.7 * (5 / 7) ** ratedContests) * ((participants - 1) / (participants + 7));

/**
 * Rates one contest and returns the new ratings in the same order. A performance is the rating at
 * which somebody would be expected to finish halfway (geometrically) between the place their
 * rating promised and the one they took.
 */
export const rateContest = (participants: { rating: Rating; score: number }[]): Rating[] =>
    participants.map(({ rating, score }, index) => {
        const opponents = participants.filter((_, other) => other !== index);
        const elos = opponents.map((it) => it.rating.elo);
        const better = opponents.filter((it) => it.score > score).length;
        const tied = opponents.filter((it) => it.score === score).length;

        const place = 1 + better + tied / 2;
        const performance = solve(
            (elo) => expectedPlace(elo, elos),
            Math.sqrt(place * expectedPlace(rating.elo, elos)),
            [0, MAX_ELO]
        );
        const step = stepSize(rating.rated_contests, participants.length);

        return {
            elo: Math.max(0, Math.round(rating.elo + step * (performance - rating.elo))),
            rated_contests: rating.rated_contests + 1,
        };
    });

/**
 * The rating at which a problem would be solved half of the time, from the ratings people had
 * before the contest and whether they solved it.
 */
export const estimateDifficulty = (participants: { elo: number; solved: boolean }[]) => {
    const elos = participants.map((it) => it.elo);
    const solves = participants.filter((it) => it.solved).length;

    return solve(
        (difficulty) => elos.reduce((sum, elo) => sum + winProbability(elo, difficulty), 0),
        solves,
        [MIN_DIFFICULTY, Math.max(...elos) + SCALE / 2]
    );
};
