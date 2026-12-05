import type {
    ContestMemberWithInfo,
    ExamFinalSubmissionWithProblemId,
    ExamGradingScale,
} from "@kontestis/models";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { VisibleProblem } from "@/api/problems";
import { sortProblems } from "@/features/arena/model";
import { gradeFor } from "@/features/management/shared/grading";

export type ReviewState = "reviewed" | "pending" | "none";

export const reviewState = (
    submissions: Pick<ExamFinalSubmissionWithProblemId, "reviewed">[]
): ReviewState =>
    submissions.length === 0
        ? "none"
        : submissions.every((it) => it.reviewed)
        ? "reviewed"
        : "pending";

/** One task of one participant: the problem and the submission they want graded, if any. */
export type TaskResult = {
    problem: VisibleProblem;
    /** Position of the problem in the exam (its letter). */
    index: number;
    final?: ExamFinalSubmissionWithProblemId;
};

/** One participant's exam added up: every task, the points and what is still to review. */
export type Tally = {
    tasks: TaskResult[];
    points: number;
    maxScore: number;
    /** 0–1 share of the exam's maximum. */
    ratio: number;
    grade: string | undefined;
    finals: number;
    reviewed: number;
    state: ReviewState;
};

export type ParticipantResult = Tally & { member: ContestMemberWithInfo };

export type ExamResults = {
    problems: VisibleProblem[];
    maxScore: number;
    /** Ranked participants (staff and their test runs are left out), by name. */
    rows: ParticipantResult[];
    finals: number;
    reviewed: number;
    withoutFinals: number;
};

export const maxScoreOf = (problems: VisibleProblem[]) =>
    problems.reduce((sum, problem) => sum + problem.score, 0);

/**
 * Adds up one participant's exam from the tasks (already in exam order) and their final
 * submissions. Points count what the grader entered, which starts out as the automatic score.
 */
export const tally = (
    problems: VisibleProblem[],
    finals: ExamFinalSubmissionWithProblemId[],
    scales: ExamGradingScale[]
): Tally => {
    const byProblem = new Map(finals.map((final) => [final.problem_id.toString(), final]));
    const tasks = problems.map((problem, index) => ({
        problem,
        index,
        final: byProblem.get(problem.id.toString()),
    }));
    const own = tasks.flatMap((task) => (task.final ? [task.final] : []));
    const points = own.reduce((sum, final) => sum + final.final_score, 0);
    const maxScore = maxScoreOf(problems);

    return {
        tasks,
        points,
        maxScore,
        ratio: maxScore > 0 ? points / maxScore : 0,
        grade: scales.length > 0 ? gradeFor(scales, points, maxScore) : undefined,
        finals: own.length,
        reviewed: own.filter((final) => final.reviewed).length,
        state: reviewState(own),
    };
};

/** Joins members, tasks and final submissions into what the grading screens show. */
export const buildResults = ({
    members,
    problems: unsorted,
    finals,
    scales,
}: {
    members: ContestMemberWithInfo[];
    problems: VisibleProblem[];
    finals: ExamFinalSubmissionWithProblemId[];
    scales: ExamGradingScale[];
}): ExamResults => {
    const problems = sortProblems(unsorted);
    const byUser = new Map<string, ExamFinalSubmissionWithProblemId[]>();

    for (const final of finals) {
        const key = final.user_id.toString();

        byUser.set(key, [...(byUser.get(key) ?? []), final]);
    }

    const rows = members
        .map(
            (member): ParticipantResult => ({
                member,
                ...tally(problems, byUser.get(member.user_id.toString()) ?? [], scales),
            })
        )
        .sort((a, b) => a.member.full_name.localeCompare(b.member.full_name));

    return {
        problems,
        maxScore: maxScoreOf(problems),
        rows,
        finals: rows.reduce((sum, row) => sum + row.finals, 0),
        reviewed: rows.reduce((sum, row) => sum + row.reviewed, 0),
        withoutFinals: rows.filter((row) => row.finals === 0).length,
    };
};

/** One stop of a grading pass: a final submission with whose it is and for which task. */
export type ReviewItem = {
    final: ExamFinalSubmissionWithProblemId;
    member: ContestMemberWithInfo;
    task: TaskResult;
};

/**
 * Which way a grader walks through the submissions: participant by participant (finish one
 * student's exam before the next) or task by task (grade the same task for everyone in a row,
 * which keeps the marking consistent).
 */
export type ReviewOrder = "participant" | "task";

export const reviewQueue = (rows: ParticipantResult[], order: ReviewOrder): ReviewItem[] => {
    const items = rows.flatMap((row) =>
        row.tasks.flatMap((task) =>
            task.final ? [{ final: task.final, member: row.member, task }] : []
        )
    );

    // rows come sorted by name and tasks in exam order, and the sort is stable
    return order === "task" ? items.sort((a, b) => a.task.index - b.task.index) : items;
};

/** The next submission still waiting for a review after `current`, wrapping around. */
export const nextUnreviewed = (queue: ReviewItem[], currentId?: bigint) => {
    const index = queue.findIndex((item) => item.final.id === currentId);
    const ahead = [...queue.slice(index + 1), ...queue.slice(0, Math.max(index, 0))];

    return ahead.find((item) => !item.final.reviewed);
};

/** Where a submission sits in a grading pass, and what is on either side of it. */
export const reviewPosition = (queue: ReviewItem[], currentId: bigint) => {
    const index = queue.findIndex((item) => item.final.id === currentId);

    return {
        /** -1 when the submission is not part of the pass (a staff member's test run). */
        index,
        previous: index > 0 ? queue[index - 1] : undefined,
        next: index === -1 ? queue[0] : queue[index + 1],
        nextUnreviewed: nextUnreviewed(queue, currentId),
        left: queue.filter((item) => !item.final.reviewed).length,
    };
};

type ReviewOrderState = { order: ReviewOrder; setOrder: (order: ReviewOrder) => void };

/** The grader's preferred walking order, remembered across reviews and sessions. */
export const useReviewOrder = create<ReviewOrderState>()(
    persist((set) => ({ order: "participant", setOrder: (order) => set({ order }) }), {
        name: "@kontestis/web/review-order",
    })
);
