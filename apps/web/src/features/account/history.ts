import {
    ContestMemberPermissionNames,
    ContestMemberPermissions,
    type ContestWithPermissions,
} from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { hasPermission, type PermissionData } from "permissio";
import { useMemo } from "react";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { useCoarseNow } from "@/hooks/useNow";
import { compareContests, type ContestPhase, contestPhase } from "@/lib/contest";

export type ContestEntry = {
    contest: ContestWithPermissions;
    phase: ContestPhase;
    /** The viewer's total; `undefined` when nothing they submitted was scored. */
    points?: number;
    /** What the contest is worth, when its problems are visible to the viewer. */
    max?: number;
    /** Holds contest rights beyond taking part (jury, organiser). */
    staff: boolean;
};

const isStaff = (permissions: PermissionData) =>
    ContestMemberPermissionNames.some(
        (name) => name !== "VIEW" && hasPermission(permissions, ContestMemberPermissions[name])
    );

/**
 * The contests of the selected organisation the viewer is a member of, each with what they
 * scored and what it was worth: live ones first, then upcoming, then the past, newest first.
 * Memberships come back for every organisation, so they are joined with this organisation's
 * contest list rather than fetched one by one.
 */
export const useContestHistory = () => {
    const now = useCoarseNow();
    const { data: contests } = useQuery(contestQueries.all());
    const { data: memberships } = useQuery(contestQueries.selfMemberships());
    const { data: problems } = useQuery(problemQueries.summaries());

    return useMemo(() => {
        if (!contests || !memberships) return { entries: [] as ContestEntry[], isPending: true };

        const worth = new Map<string, number>();

        for (const problem of problems ?? []) {
            const key = problem.contest_id.toString();

            worth.set(key, (worth.get(key) ?? 0) + problem.score);
        }

        const byId = new Map(contests.map((contest) => [contest.id.toString(), contest]));
        const entries: ContestEntry[] = [];

        for (const membership of memberships) {
            const contest = byId.get(membership.contest_id.toString());

            if (!contest) continue;

            const scores = Object.values(membership.score ?? {});

            entries.push({
                contest,
                phase: contestPhase(contest, now),
                points:
                    scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) : undefined,
                max: worth.get(contest.id.toString()),
                staff: isStaff(membership.contest_permissions),
            });
        }

        entries.sort((a, b) => compareContests(a.contest, b.contest, now));

        return { entries, isPending: false };
    }, [contests, memberships, problems, now]);
};

/** Mean share of the available points over finished contests the viewer scored in. */
export const averageScore = (entries: ContestEntry[]) => {
    const ratios = entries
        .filter(
            (entry) =>
                entry.phase === "finished" &&
                !entry.contest.exam &&
                entry.points !== undefined &&
                !!entry.max
        )
        .map((entry) => Math.min(1, entry.points! / entry.max!));

    return ratios.length > 0
        ? ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length
        : undefined;
};
