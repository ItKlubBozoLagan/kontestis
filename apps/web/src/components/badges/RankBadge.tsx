import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

/**
 * A rank colour as readable text. The rank hues are fixed and some of them (the green, the gold)
 * vanish on a light page while others (the blue, the grey) sink into a dark one, so the hue is
 * pulled towards the theme's foreground: darker on light, lighter on dark.
 */
export const rankInk = (color: string) => `color-mix(in oklab, ${color} 62%, var(--foreground))`;

/** Soft chip in a rank colour: tinted fill, hairline of the same hue and readable ink. */
export const rankTint = (color: string): CSSProperties => ({
    color: rankInk(color),
    backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
});

/**
 * A rating as its rank: the rank's dot and name (or a custom label), optionally with the Elo.
 * Without a rating it says so.
 */
export const RankBadge = ({
    elo,
    label,
    showElo = false,
    className,
}: {
    elo: number | undefined;
    label?: string;
    showElo?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const chip =
        "inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold whitespace-nowrap tabular-nums";

    if (elo === undefined)
        return (
            <span className={cn(chip, "text-muted-foreground font-normal", className)}>
                {t("ranks.unrated")}
            </span>
        );

    const rank = rankFromElo(elo);
    const name = t(`ranks.${rank.name}`);

    return (
        <span
            title={label ? name : undefined}
            className={cn(chip, className)}
            style={rankTint(rank.color)}
        >
            <span
                aria-hidden
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: rank.color }}
            />
            {label ?? name}
            {showElo && <span className="font-normal opacity-75">{elo}</span>}
        </span>
    );
};
