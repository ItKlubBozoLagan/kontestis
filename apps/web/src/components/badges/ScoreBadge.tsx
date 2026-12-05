import { cn } from "@/lib/utils";

/** The same three states a problem has everywhere else: nothing, some of it, all of it. */
const tone = (score: number, max: number) => {
    if (max <= 0) return "text-muted-foreground";

    if (score <= 0) return "text-bad";

    if (score < max) return "text-partial";

    return "text-ok";
};

/** "score/max": the score in its signal colour, what it is out of in grey. */
export const ScoreBadge = ({
    score,
    max,
    className,
    dimWhenUnattempted = false,
}: {
    score: number | null | undefined;
    max: number;
    className?: string;
    dimWhenUnattempted?: boolean;
}) => {
    const unattempted = score === null || score === undefined;
    const dim = unattempted && dimWhenUnattempted;

    return (
        <span className={cn("font-mono text-sm font-semibold tabular-nums", className)}>
            <span className={dim ? "text-muted-foreground" : tone(score ?? 0, max)}>
                {dim ? "–" : score ?? 0}
            </span>
            <span className="text-muted-foreground font-normal">/{max}</span>
        </span>
    );
};
