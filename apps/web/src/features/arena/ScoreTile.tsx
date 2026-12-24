import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import { scoreStep } from "@/lib/scoreStep";
import { cn } from "@/lib/utils";

/**
 * One score of the standings, or a total: a tile as wide as its column, tinted by how much of
 * the points it is, with the number in the same hue.
 */
export const ScoreTile = ({
    score,
    max,
    total = false,
}: {
    /** Absent when the contestant never submitted. */
    score: number | undefined;
    max: number;
    total?: boolean;
}) => {
    const { t } = useTranslation();

    if (score === undefined)
        return (
            <span
                role="img"
                aria-label={t("arena.status.unattempted")}
                className="text-muted-foreground/60"
            >
                –
            </span>
        );

    // worth nothing, so there is nothing to grade
    if (max <= 0) return <span className="text-muted-foreground">{score}</span>;

    const step = scoreStep(score, max);
    // zero is stronger than the rest, to tell it from full marks without seeing the hue
    const strong = total || step === 0;

    return (
        <span
            style={
                {
                    "--fill": `var(--score-${step})`,
                    "--ink": `var(--score-${step}-ink)`,
                } as CSSProperties
            }
            className={cn(
                "mx-[3px] flex h-6 items-center justify-center rounded",
                // mixed with the card, not see-through: hovering must not shift the colour
                "bg-[color-mix(in_srgb,var(--fill)_var(--share),var(--card))]",
                strong
                    ? "text-[color-mix(in_oklab,var(--ink)_78%,var(--foreground))]"
                    : "text-(--ink) [--share:30%]",
                total && "text-[15px] font-bold [--share:42%]",
                !total && "font-semibold",
                !total && step === 0 && "[--share:38%]"
            )}
        >
            {score}
        </span>
    );
};
