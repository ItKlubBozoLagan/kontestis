import type { SubmissionByProblemResponse } from "@kontestis/models";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { submissionQueries } from "@/api/submissions";
import type { Arena } from "@/features/arena/context";
import { problemLetter } from "@/features/arena/model";
import { useRunsStore } from "@/features/arena/runs";
import { runTone } from "@/features/arena/verdict";

type CompletedRun = Extract<SubmissionByProblemResponse, { completed: true }>;

/** How long a freshly judged run stays "revealed" (highlighted) in its list. */
const REVEAL_FOR = 8000;

const announce = { ok: toast.success, partial: toast.warning } as const;

/**
 * Follows every submission that is being judged until its verdict arrives — wherever in the
 * arena the contestant has moved on to. When it does, everything the score feeds is refreshed
 * (problem strip, totals, standings) and, if they are no longer looking at that problem, they
 * are told right away instead of having to go back and check.
 */
export const RunWatcher = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { problemId: onScreen } = useParams();
    const judging = useRunsStore((state) => state.judging);
    const settle = useRunsStore((state) => state.settle);
    const clearRevealed = useRunsStore((state) => state.clearRevealed);
    const { contest, problems } = arena;
    const contestKey = contest.id.toString();

    const watched = Object.keys(judging).filter((problemId) => judging[problemId].length > 0);
    // mounting the queries here keeps them polling while their problem is not on screen
    const results = useQueries({
        queries: watched.map((problemId) => submissionQueries.byProblem(problemId)),
    });
    const signature = results.map((result) => result.dataUpdatedAt).join(",");

    useEffect(() => {
        const landed: [string, CompletedRun][] = [];

        watched.forEach((problemId, index) => {
            for (const runId of judging[problemId]) {
                const run = results[index]?.data?.find((it) => it.id.toString() === runId);

                if (run?.completed) landed.push([problemId, run]);
            }
        });

        if (landed.length === 0) return;

        void queryClient.invalidateQueries({ queryKey: ["problems", "scores"] });
        void queryClient.invalidateQueries({ queryKey: ["problems", "summaries"] });
        void queryClient.invalidateQueries({ queryKey: ["contests", contestKey, "leaderboard"] });

        for (const [problemId, run] of landed) {
            const runId = run.id.toString();

            settle(problemId, runId);
            setTimeout(() => clearRevealed(runId), REVEAL_FOR);

            if (problemId === onScreen) continue;

            const index = problems.findIndex((problem) => problem.id.toString() === problemId);
            const problem = problems[index];

            if (!problem) continue;

            const tone = runTone(run.verdict, run.awarded_score, problem.score);

            (announce[tone as keyof typeof announce] ?? toast.error)(
                `${problemLetter(index)} · ${problem.title}`,
                {
                    description: `${t(`verdicts.${run.verdict}`, {
                        defaultValue: run.verdict,
                    })} · ${run.awarded_score}/${problem.score}`,
                    duration: 10_000,
                    action: {
                        label: t("arena.runs.details"),
                        onClick: () => navigate(`/problem/${problemId}?run=${runId}`),
                    },
                }
            );
        }
        // `signature` stands for the query results, `judging` for what is being followed
    }, [signature, judging]);

    return null;
};
