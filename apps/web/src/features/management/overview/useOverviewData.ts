import type { Contest } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { sortProblems } from "@/features/arena/model";
import { rankMembers } from "@/features/arena/standings";
import { isRanked } from "@/features/management/participants/roles";

const LIVE_INTERVAL = 20_000;

/**
 * What every phase of the overview is built from: the participants with their scores (ranked)
 * and the problems in contest order. The standings are polled while `live`.
 */
export const useOverviewData = (contest: Contest, live = false) => {
    // the full member list, not the public leaderboard: organisers also need the contestants
    // from outside the organisation, the same people the participants page lists
    const { data: everyone } = useSuspenseQuery({
        ...contestQueries.leaderboard(contest.id, true),
        refetchInterval: live ? LIVE_INTERVAL : false,
    });
    const members = useMemo(() => everyone.filter(isRanked), [everyone]);
    const { data: unsorted } = useSuspenseQuery(problemQueries.byContest(contest.id));

    const problems = useMemo(() => sortProblems(unsorted), [unsorted]);
    const rows = useMemo(() => rankMembers(members), [members]);
    const maxScore = useMemo(
        () => problems.reduce((sum, problem) => sum + problem.score, 0),
        [problems]
    );

    return { members, problems, rows, maxScore };
};
