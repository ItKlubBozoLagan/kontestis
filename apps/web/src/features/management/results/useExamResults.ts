import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { contestQueries } from "@/api/contests";
import { managementQueries } from "@/api/extra-management";
import { problemQueries } from "@/api/problems";
import { buildResults, reviewQueue, useReviewOrder } from "@/features/management/results/model";

type Id = bigint | string;

/** Exam results of every participant; suspends, for pages inside the contest workspace. */
export const useExamResults = (contestId: Id) => {
    const { data: members } = useSuspenseQuery(contestQueries.leaderboard(contestId));
    const { data: problems } = useSuspenseQuery(problemQueries.byContest(contestId));
    const { data: scales } = useSuspenseQuery(contestQueries.gradingScales(contestId));
    const { data: finals } = useSuspenseQuery(managementQueries.contestFinalSubmissions(contestId));

    const results = useMemo(
        () => buildResults({ members, problems, finals, scales }),
        [members, problems, finals, scales]
    );

    return { ...results, scales };
};

/**
 * The grading pass a review belongs to, in the grader's preferred order. Loaded in the
 * background: a review can be read and saved before (or without) knowing what comes next.
 */
export const useReviewQueue = (contestId: Id) => {
    const order = useReviewOrder((state) => state.order);
    const { data: members } = useQuery(contestQueries.leaderboard(contestId));
    const { data: problems } = useQuery(problemQueries.byContest(contestId));
    const { data: finals } = useQuery(managementQueries.contestFinalSubmissions(contestId));

    return useMemo(() => {
        if (!members || !problems || !finals) return undefined;

        const results = buildResults({ members, problems, finals, scales: [] });

        return { ...results, queue: reviewQueue(results.rows, order) };
    }, [members, problems, finals, order]);
};
