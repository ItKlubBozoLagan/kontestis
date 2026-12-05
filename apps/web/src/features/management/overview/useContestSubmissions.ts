import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useCallback } from "react";

import type { VisibleProblem } from "@/api/problems";
import { type ProblemSubmissionListItem, submissionQueries } from "@/api/submissions";
import { snowflakeTime } from "@/lib/snowflake";

const LIVE_INTERVAL = 15_000;

export type FeedSubmission = ProblemSubmissionListItem & {
    problem: VisibleProblem;
    /** Position of the problem in contest order (its letter). */
    index: number;
    /** When it was sent (ms), read from the id. */
    at: number;
};

/**
 * Every submission of a contest, newest first, merged from the per-problem staff lists (there
 * is no contest-wide endpoint). Polled while `live`. `problems` must be referentially stable.
 */
export const useContestSubmissions = (problems: VisibleProblem[], live: boolean) => {
    const combine = useCallback(
        (results: UseQueryResult<ProblemSubmissionListItem[]>[]) => {
            const all: FeedSubmission[] = results.flatMap((result, index) =>
                (result.data ?? []).map((submission) => ({
                    ...submission,
                    problem: problems[index],
                    index,
                    at: snowflakeTime(submission.id).getTime(),
                }))
            );

            // snowflakes grow with creation time
            all.sort((a, b) => (a.id === b.id ? 0 : a.id > b.id ? -1 : 1));

            return { all, isPending: results.some((result) => result.isPending) };
        },
        [problems]
    );

    return useQueries({
        queries: problems.map((problem) => ({
            ...submissionQueries.allForProblem(problem.id),
            refetchInterval: live ? LIVE_INTERVAL : (false as const),
        })),
        combine,
    });
};
