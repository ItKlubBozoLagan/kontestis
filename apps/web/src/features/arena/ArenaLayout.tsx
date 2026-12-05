import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { Outlet, useParams } from "react-router";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { ErrorView } from "@/components/common/ErrorView";
import { Skeleton } from "@/components/ui/skeleton";
import { AnnouncementBanner } from "@/features/arena/AnnouncementBanner";
import { ArenaHeader } from "@/features/arena/ArenaHeader";
import type { Arena } from "@/features/arena/context";
import { sortProblems } from "@/features/arena/model";
import { RunInspector } from "@/features/arena/RunInspector";
import { RunWatcher } from "@/features/arena/RunWatcher";
import { useContestMoments } from "@/features/arena/useContestMoments";
import { useExamFinals } from "@/features/contests/examFinals";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useContestPhase } from "@/lib/clock";
import { useUiStore } from "@/stores/ui";

/** How long after the start an empty problem list is still treated as "not unlocked yet". */
const UNLOCK_GRACE = 3 * 60_000;

const ArenaSkeleton = () => (
    <div className="flex flex-1 flex-col gap-6 p-6" aria-busy>
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-40 w-full max-w-3xl" />
        <Skeleton className="h-64 w-full max-w-3xl" />
    </div>
);

const ArenaBody = ({ contestId }: { contestId: string }) => {
    const queryClient = useQueryClient();
    const contestQuery = useQuery(contestQueries.detail(contestId));
    const contest = contestQuery.data;

    if (contestQuery.error)
        return <ErrorView error={contestQuery.error} onRetry={() => contestQuery.refetch()} />;

    if (!contest) return <ArenaSkeleton />;

    return <ArenaReady contest={contest} queryClient={queryClient} />;
};

const ArenaReady = ({
    contest,
    queryClient,
}: {
    contest: Arena["contest"];
    queryClient: ReturnType<typeof useQueryClient>;
}) => {
    const phase = useContestPhase(contest);
    const access = useContestAccess(contest);
    const start = contest.start_time.getTime();
    const problemsQuery = useQuery({
        ...problemQueries.byContest(contest.id),
        // The server unlocks the problems by its own clock. A browser whose clock runs a little
        // ahead asks too early and gets an empty list, so keep asking for the first minutes.
        refetchInterval: (query) =>
            phase === "running" &&
            (query.state.data?.length ?? 0) === 0 &&
            Date.now() - start < UNLOCK_GRACE
                ? 2000
                : false,
    });
    const { data: scores } = useQuery(problemQueries.scores());
    const { byProblem: finals } = useExamFinals(contest);
    const setArenaContestId = useUiStore((state) => state.setArenaContestId);
    const contestKey = contest.id.toString();

    useContestMoments(contest);

    useEffect(() => {
        setArenaContestId(contestKey);

        return () => setArenaContestId(null);
    }, [contestKey, setArenaContestId]);

    // the problem list unlocks the moment the contest starts
    const previousPhase = useRef(phase);

    useEffect(() => {
        if (previousPhase.current !== phase)
            void queryClient.invalidateQueries({
                queryKey: problemQueries.byContest(contestKey).queryKey,
            });

        previousPhase.current = phase;
    }, [phase, contestKey, queryClient]);

    const problems = useMemo(() => sortProblems(problemsQuery.data ?? []), [problemsQuery.data]);

    // the list already carries full statements: seed the per-problem cache so switching
    // between problems is instant and never shows a spinner
    useEffect(() => {
        for (const problem of problemsQuery.data ?? []) {
            const { queryKey } = problemQueries.detail(problem.id);

            if (!queryClient.getQueryData(queryKey)) queryClient.setQueryData(queryKey, problem);
        }
    }, [problemsQuery.data, queryClient]);

    const arena = useMemo<Arena>(() => {
        const own: Record<string, number> = {};

        for (const problem of problems) {
            const score = scores?.[problem.id.toString()];

            if (score !== undefined) own[problem.id.toString()] = score;
        }

        return {
            contest,
            phase,
            problems,
            problemsPending: problemsQuery.isPending,
            scores: own,
            finals,
            access,
            total: Object.values(own).reduce((sum, score) => sum + score, 0),
            max: problems.reduce((sum, problem) => sum + problem.score, 0),
        };
        // `access` is rebuilt every render, so depend on what it is derived from instead
    }, [
        contest,
        phase,
        problems,
        problemsQuery.isPending,
        scores,
        finals,
        access.isRegistered,
        access.canViewPrivate,
        access.canEdit,
        access.member,
    ]);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <ArenaHeader arena={arena} />
            <AnnouncementBanner arena={arena} />
            <div className="flex min-h-0 flex-1 flex-col">
                <AsyncBoundary fallback={<ArenaSkeleton />}>
                    <Outlet context={arena} />
                </AsyncBoundary>
            </div>
            <RunInspector arena={arena} />
            <RunWatcher arena={arena} />
        </div>
    );
};

/**
 * The contest arena: one persistent workspace for a contest. The header (problem strip, clock)
 * stays mounted while the viewer moves between the briefing, problems, standings and inbox, so
 * nothing reloads or jumps during a contest. Reached by contest id or by problem id.
 */
export const ArenaLayout = () => {
    const { contestId, problemId } = useParams();
    const lastContestId = useRef<string | undefined>(undefined);
    const problemQuery = useQuery({
        ...problemQueries.detail(problemId ?? "0"),
        enabled: !contestId && !!problemId,
    });

    const resolved = contestId ?? problemQuery.data?.contest_id.toString();

    if (resolved) lastContestId.current = resolved;

    if (!resolved && problemQuery.error)
        return <ErrorView error={problemQuery.error} onRetry={() => problemQuery.refetch()} />;

    // keep the previous arena on screen while an uncached problem resolves its contest
    const active = resolved ?? lastContestId.current;

    if (!active) return <ArenaSkeleton />;

    return <ArenaBody key={active} contestId={active} />;
};
