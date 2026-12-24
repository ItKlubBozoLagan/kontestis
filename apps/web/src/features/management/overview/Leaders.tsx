import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { RankDot } from "@/components/badges/RankDot";
import { type StandingRow, useFlip } from "@/features/arena/standings";
import { cn } from "@/lib/utils";

/** Id of the full standings section the "everyone" link scrolls to. */
export const STANDINGS_ANCHOR = "standings";

/**
 * The top of the standings, compact enough to sit next to everything else: place, name and
 * total. Rows glide when someone overtakes. The full table lives further down the page; the link
 * in the header jumps to it.
 */
export const Leaders = ({
    rows,
    showRanks,
    limit = 8,
    className,
}: {
    rows: StandingRow[];
    /** The contest's setting: rating ranks next to the names. */
    showRanks: boolean;
    limit?: number;
    className?: string;
}) => {
    const { t } = useTranslation();
    const shown = rows.slice(0, limit);
    const flip = useFlip<HTMLOListElement>(shown.map((row) => row.id).join(","));

    return (
        <section className={cn("panel flex flex-col overflow-hidden", className)}>
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1">
                <h2 className="eyebrow">{t("contests.leaderboard.running")}</h2>
                {rows.length > 0 && (
                    <button
                        type="button"
                        onClick={() =>
                            document
                                .querySelector(`#${STANDINGS_ANCHOR}`)
                                ?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                        className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                    >
                        {t("management.overview.leaders.all", { count: rows.length })}
                        <ChevronDown className="size-3.5" />
                    </button>
                )}
            </header>
            {rows.length === 0 ? (
                <p className="text-muted-foreground px-4 pt-2 pb-6 text-center text-sm">
                    {t("management.overview.noStandings")}
                </p>
            ) : (
                <ol ref={flip} className="flex flex-col px-2 pb-2">
                    {shown.map((row) => (
                        <li
                            key={row.id.toString()}
                            data-flip-key={row.id.toString()}
                            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm"
                        >
                            <span
                                className={cn(
                                    "w-5 shrink-0 text-right font-mono text-xs tabular-nums",
                                    row.place <= 3 && row.total > 0
                                        ? "font-semibold"
                                        : "text-muted-foreground"
                                )}
                            >
                                {row.place}
                            </span>
                            {showRanks && row.elo !== undefined && <RankDot elo={row.elo} />}
                            <span className="min-w-0 flex-1 truncate">{row.full_name}</span>
                            <span className="w-9 shrink-0 text-right font-mono text-xs font-semibold tabular-nums">
                                {row.total}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};
