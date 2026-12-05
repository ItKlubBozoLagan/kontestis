import type { ContestMemberWithInfo, ExamFinalSubmission } from "@kontestis/models";

import type { VisibleProblem } from "@/api/problems";
import { type ProblemStatus, problemStatus } from "@/features/arena/model";
import { verdictStyle } from "@/features/arena/verdict";
import type { FeedSubmission } from "@/features/management/overview/useContestSubmissions";

/**
 * How far the grading of an exam is: the final submissions participants picked and how many of
 * them a grader has signed off. Staff test runs are left out, as on the results page.
 */
export const reviewProgress = (
    finals: Pick<ExamFinalSubmission, "user_id" | "reviewed">[],
    members: Pick<ContestMemberWithInfo, "user_id">[]
) => {
    const participants = new Set(members.map((member) => member.user_id.toString()));
    const picked = finals.filter((final) => participants.has(final.user_id.toString()));

    return { finals: picked.length, reviewed: picked.filter((final) => final.reviewed).length };
};

/** How the field stands on one problem: participants per outcome, plus the traffic it got. */
export type ProblemTally = Record<ProblemStatus, number> & {
    problem: VisibleProblem;
    index: number;
    submissions: number;
};

export const tallyProblems = (
    problems: VisibleProblem[],
    members: ContestMemberWithInfo[],
    submissions: FeedSubmission[]
): ProblemTally[] => {
    const traffic = new Map<number, number>();

    for (const submission of submissions)
        traffic.set(submission.index, (traffic.get(submission.index) ?? 0) + 1);

    return problems.map((problem, index) => {
        const key = problem.id.toString();
        const tally: ProblemTally = {
            problem,
            index,
            submissions: traffic.get(index) ?? 0,
            full: 0,
            partial: 0,
            zero: 0,
            unattempted: 0,
        };

        for (const member of members) tally[problemStatus(member.score?.[key], problem.score)]++;

        return tally;
    });
};

export type ActivityBucket = { total: number; accepted: number };

/** Submissions per equal slice of the contest window, for the activity sparkline. */
export const activityBuckets = (
    submissions: FeedSubmission[],
    start: number,
    end: number,
    count: number
): ActivityBucket[] => {
    const buckets = Array.from({ length: count }, () => ({ total: 0, accepted: 0 }));
    const span = (end - start) / count;

    for (const submission of submissions) {
        if (submission.at < start || submission.at > end) continue;

        const bucket = buckets[Math.min(count - 1, Math.floor((submission.at - start) / span))];

        bucket.total++;

        if (submission.verdict === "accepted") bucket.accepted++;
    }

    return buckets;
};

/** Distinct participants (staff test runs don't count) who submitted at or after `since`. */
export const submitters = (
    submissions: FeedSubmission[],
    members: ContestMemberWithInfo[],
    since = 0
) => {
    const participants = new Set(members.map((member) => member.user_id.toString()));
    const users = new Set<string>();

    for (const submission of submissions) {
        const user = submission.user_id.toString();

        if (submission.at >= since && participants.has(user)) users.add(user);
    }

    return users.size;
};

const VERDICT_ORDER = [
    "accepted",
    "wrong_answer",
    "time_limit_exceeded",
    "memory_limit_exceeded",
    "runtime_error",
    "compilation_error",
];

/** Verdicts that share a signal colour with the one before them, so they are drawn lighter. */
const FADED = new Set(["memory_limit_exceeded", "compilation_error"]);

/** Submissions per verdict, best first; anything unusual is folded into the last `other`. */
export const verdictBreakdown = (submissions: FeedSubmission[]) => {
    const counts = new Map<string, number>();

    for (const { verdict } of submissions) {
        const key = VERDICT_ORDER.includes(verdict) ? verdict : "other";

        counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [...VERDICT_ORDER, "other"]
        .filter((verdict) => counts.has(verdict))
        .map((verdict) => ({
            verdict,
            count: counts.get(verdict)!,
            tone: verdict === "other" ? ("muted" as const) : verdictStyle(verdict).tone,
            faded: FADED.has(verdict),
        }));
};

/** "45s", "12m", "3h", "20d": how long ago, in the one unit that matters. */
export const shortAge = (millis: number) => {
    const seconds = Math.max(0, Math.floor(millis / 1000));

    if (seconds < 60) return `${seconds}s`;

    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;

    if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;

    return `${Math.floor(seconds / 86_400)}d`;
};

export type FirstSolve = { problem: VisibleProblem; index: number; solve?: FeedSubmission };

/**
 * Which participant reached full marks on each problem first. `submissions` are newest first
 * (as `useContestSubmissions` returns them), so the last match seen is the earliest one.
 */
export const firstSolves = (
    problems: VisibleProblem[],
    members: ContestMemberWithInfo[],
    submissions: FeedSubmission[]
): FirstSolve[] => {
    const participants = new Set(members.map((member) => member.user_id.toString()));
    const first = new Map<number, FeedSubmission>();

    for (const submission of submissions) {
        const { score } = submission.problem;

        if (
            score > 0 &&
            submission.awarded_score >= score &&
            participants.has(submission.user_id.toString())
        )
            first.set(submission.index, submission);
    }

    return problems.map((problem, index) => ({ problem, index, solve: first.get(index) }));
};
