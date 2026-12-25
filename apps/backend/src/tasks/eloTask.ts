import { Snowflake } from "@kontestis/models";

import { inArray } from "../database/postgres/criteria";
import {
    estimateDifficulty,
    MIN_RATED_PARTICIPANTS,
    rateContest,
    Rating,
    UNRATED,
} from "../lib/elo";
import { Logger } from "../lib/logger";
import {
    EloHistoryEntry,
    RatedResult,
    Repositories,
    RepositoryRegistry,
} from "../repositories/Repositories";
import { R } from "../utils/remeda";

const updateDifficulties = async (
    repositories: RepositoryRegistry,
    contestId: Snowflake,
    participants: (RatedResult & { rating: Rating })[]
) => {
    const problems = await repositories.problems.selectWithTotalPoints(contestId);

    for (const problem of problems) {
        if (problem.total_points === 0) continue;

        const difficulty = estimateDifficulty(
            participants.map(({ rating, points }) => ({
                elo: rating.elo,
                solved: points?.[problem.id.toString()] === problem.total_points,
            }))
        );

        await repositories.problems.setDifficulty(problem.id, Math.round(difficulty / 100) * 100);
    }
};

const inOrder = (a: RatedResult, b: RatedResult) =>
    a.ended_at.getTime() - b.ended_at.getTime() || (a.contest_id < b.contest_id ? -1 : 1);

/**
 * Calculates the ratings of an organisation from its first contest on. A rating depends on the
 * ones the opponents had, so a result that changes later (after a rejudge, for example) can reach
 * everybody. Starting over always gives the same numbers, and takes well under a second.
 */
export const recalculateRatings = (organisationId: Snowflake) =>
    Repositories.transaction(async (repositories) => {
        const contests = await repositories.contests.lockRated(organisationId);
        const [unchanged, changed] = R.partition(
            contests,
            (contest) => contest.ratings_applied || contest.results_frozen
        ).map((part) => part.map((contest) => contest.id));

        const results = [
            ...(await repositories.organisation_members.selectEloHistoryResults(unchanged)),
            ...(await repositories.contest_members.selectRatedResults(changed)),
        ];
        const byContest = R.groupBy(results, (result) => result.contest_id.toString());

        const ratings = new Map<Snowflake, Rating>();
        const history: EloHistoryEntry[] = [];

        for (const contestResults of Object.values(byContest).sort(([a], [b]) => inOrder(a, b))) {
            if (contestResults.length < MIN_RATED_PARTICIPANTS) continue;

            const [{ contest_id: contestId, ended_at }] = contestResults;
            const participants = contestResults.map((result) => ({
                ...result,
                rating: ratings.get(result.user_id) ?? UNRATED,
            }));

            if (changed.includes(contestId))
                await updateDifficulties(repositories, contestId, participants);

            for (const [index, rating] of rateContest(participants).entries()) {
                const { user_id, score } = participants[index];

                ratings.set(user_id, rating);
                history.push({ contest_id: contestId, user_id, ended_at, score, elo: rating.elo });
            }
        }

        await repositories.organisation_members.replaceRatings(organisationId, ratings);
        await repositories.organisation_members.replaceEloHistory(organisationId, history);
        await repositories.contests.update(
            { ratings_applied: true },
            { id: inArray(...contests.map((contest) => contest.id)), ratings_applied: false }
        );
    });

export const updateRatings = async () => {
    for (const organisationId of await Repositories.contests.selectOrganisationsToRate()) {
        Logger.info(`Calculating the ratings of organisation ${organisationId}`);

        await recalculateRatings(organisationId).catch((error) =>
            Logger.error("Rating calculation failed:", error)
        );
    }
};

export const startEloTask = async () => {
    Logger.info("Started ELO task");
    setInterval(() => updateRatings().catch(console.error), 60 * 1000);
};
