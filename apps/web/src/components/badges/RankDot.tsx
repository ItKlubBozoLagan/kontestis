import { useTranslation } from "react-i18next";

import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

/**
 * A rank as just its colour, for lists with no room for a `RankBadge`. Hovering names it. Somebody
 * who is unrated gets an empty dot.
 */
export const RankDot = ({ elo, className }: { elo: number | undefined; className?: string }) => {
    const { t } = useTranslation();

    if (elo === undefined)
        return (
            <span
                title={t("ranks.unrated")}
                className={cn(
                    "border-muted-foreground/50 size-2 shrink-0 rounded-full border",
                    className
                )}
            />
        );

    const rank = rankFromElo(elo);

    return (
        <span
            title={`${t(`ranks.${rank.name}`)} · ${elo}`}
            className={cn("size-2 shrink-0 rounded-full", className)}
            style={{ background: rank.color }}
        />
    );
};
