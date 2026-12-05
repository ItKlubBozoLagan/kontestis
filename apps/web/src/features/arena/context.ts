import type { Contest, ExamFinalSubmissionWithProblemId } from "@kontestis/models";
import { useOutletContext } from "react-router";

import type { VisibleProblem } from "@/api/problems";
import type { useContestAccess } from "@/hooks/useContestAccess";
import type { ContestPhase } from "@/lib/contest";

/** Everything the arena views share about the contest on screen. */
export type Arena = {
    contest: Contest;
    phase: ContestPhase;
    /** Problems in contest order; empty before the start for participants. */
    problems: VisibleProblem[];
    problemsPending: boolean;
    /** Best score of the viewer per problem id; a missing id means never attempted. */
    scores: Record<string, number>;
    /** Exam only: the viewer's chosen final submission per problem id. */
    finals: Map<string, ExamFinalSubmissionWithProblemId>;
    access: ReturnType<typeof useContestAccess>;
    /** Points the viewer currently holds and the maximum available. */
    total: number;
    max: number;
};

export const useArena = () => useOutletContext<Arena>();
