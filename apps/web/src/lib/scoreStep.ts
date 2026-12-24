export type ScoreStep = 0 | 1 | 2 | 3 | 4 | 5;

/** Share of the points in six steps: nothing, up to a quarter, half, three quarters, less than all, all. */
export const scoreStep = (score: number, max: number): ScoreStep => {
    if (max > 0 && score >= max) return 5;

    if (max <= 0 || score <= 0) return 0;

    return (Math.min(3, Math.ceil((score / max) * 4) - 1) + 1) as ScoreStep;
};
