export type ProblemStatus = "unattempted" | "zero" | "partial" | "full";

/** How far the viewer got on a problem; `undefined` means they never scored a submission. */
export const problemStatus = (score: number | undefined, max: number): ProblemStatus => {
    if (score === undefined) return "unattempted";

    if (score <= 0) return "zero";

    return score >= max ? "full" : "partial";
};

/** "A", "B", … "Z", "AA", … for the n-th problem of a contest. */
export const problemLetter = (index: number): string =>
    (index >= 26 ? problemLetter(Math.floor(index / 26) - 1) : "") +
    String.fromCodePoint(65 + (index % 26));

/** Contest order of problems: by points, then title (the order letters are assigned in). */
export const sortProblems = <T extends { score: number; title: string }>(problems: T[]) =>
    [...problems].sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));

/** Text colour for a problem status. */
export const statusText: Record<ProblemStatus, string> = {
    unattempted: "text-muted-foreground",
    zero: "text-bad",
    partial: "text-partial",
    full: "text-ok",
};

/** Solid fill for a problem status. */
export const statusFill: Record<ProblemStatus, string> = {
    unattempted: "bg-muted-foreground/30",
    zero: "bg-bad",
    partial: "bg-partial",
    full: "bg-ok",
};

/** CSS colour variable for a problem status (for SVG strokes and inline styles). */
export const statusVar: Record<ProblemStatus, string> = {
    unattempted: "var(--border)",
    zero: "var(--bad)",
    partial: "var(--partial)",
    full: "var(--ok)",
};

/**
 * One stable hue per problem of a contest, used wherever several problems are drawn together
 * (stacked standings bars). Picked to stay distinguishable in both themes.
 */
const PROBLEM_HUES = [212, 152, 38, 282, 338, 178, 62, 250, 14, 120, 310, 196];

export const problemColor = (index: number) =>
    `oklch(0.72 0.15 ${PROBLEM_HUES[index % PROBLEM_HUES.length]})`;

export const scoreRatio = (score: number | null | undefined, max: number) =>
    max > 0 ? Math.max(0, Math.min(1, (score ?? 0) / max)) : 0;
