import { create } from "zustand";

type RunsState = {
    /** problem id -> ids of the viewer's submissions that are still being judged */
    judging: Record<string, string[]>;
    /** The run whose verdict arrived last; the run list opens and animates it. */
    revealed: string | null;
    track: (problemId: string, runId: string) => void;
    settle: (problemId: string, runId: string) => void;
    clearRevealed: (runId: string) => void;
};

/**
 * The viewer's submissions that are being judged right now, across every problem. It lives
 * outside the components on purpose: contestants submit and move on to the next problem, and
 * the verdict still has to reach the scores, the standings and them.
 */
export const useRunsStore = create<RunsState>()((set) => ({
    judging: {},
    revealed: null,
    track: (problemId, runId) =>
        set((state) => {
            const known = state.judging[problemId] ?? [];

            return known.includes(runId)
                ? state
                : { judging: { ...state.judging, [problemId]: [...known, runId] } };
        }),
    settle: (problemId, runId) =>
        set((state) => ({
            judging: {
                ...state.judging,
                [problemId]: (state.judging[problemId] ?? []).filter((it) => it !== runId),
            },
            revealed: runId,
        })),
    clearRevealed: (runId) =>
        set((state) => (state.revealed === runId ? { revealed: null } : state)),
}));
