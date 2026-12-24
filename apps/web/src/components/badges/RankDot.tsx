import { useTranslation } from "react-i18next";

import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

/** A rank as just its colour, for lists with no room for a `RankBadge`. Hovering names it. */
export const RankDot = ({ elo, className }: { elo: number; className?: string }) => {
    const { t } = useTranslation();
    const rank = rankFromElo(elo);

    return (
        <span
            title={`${t(`ranks.${rank.name}`)} · ${elo}`}
            className={cn("size-2 shrink-0 rounded-full", className)}
            style={{ background: rank.color }}
        />
    );
};
