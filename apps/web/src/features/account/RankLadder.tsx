import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { rankInk } from "@/components/badges/RankBadge";
import { nextRank, rankFromElo, RANKS } from "@/lib/rank";
import { cn } from "@/lib/utils";

type Rung = "reached" | "current" | "next" | "ahead";

const rungState = (index: number, current: number): Rung => {
    if (index < current) return "reached";

    if (index === current) return "current";

    return index === current + 1 ? "next" : "ahead";
};

/** The rung's marker: solid once reached, haloed where the viewer stands, hollow above. */
const Marker = ({ state, color }: { state: Rung; color: string }) => {
    const hollow = state === "next" || state === "ahead";

    return (
        <span className="relative z-10 flex size-5 shrink-0 items-center justify-center">
            <span
                className={cn(
                    "rounded-full",
                    state === "current" ? "size-3.5" : "size-3",
                    hollow && "bg-card border-2"
                )}
                style={
                    hollow
                        ? { borderColor: `color-mix(in srgb, ${color} 70%, transparent)` }
                        : {
                              backgroundColor: color,
                              boxShadow:
                                  state === "current"
                                      ? `0 0 0 4px color-mix(in srgb, ${color} 28%, transparent)`
                                      : undefined,
                          }
                }
            />
        </span>
    );
};

/** What the rung means for the viewer: done, standing here, or how far away. */
const Note = ({ state, elo, min }: { state: Rung; elo: number | undefined; min: number }) => {
    const { t } = useTranslation();

    if (elo === undefined || state === "ahead") return null;

    if (state === "reached")
        return (
            <Check
                className="text-muted-foreground size-4 shrink-0"
                aria-label={t("account.ladder.reached")}
            />
        );

    return (
        <span className="flex shrink-0 flex-col items-end leading-tight">
            <span className="font-mono text-sm font-semibold tabular-nums">
                {state === "current" ? elo : t("account.ladder.toGo", { points: min - elo })}
            </span>
            <span className="text-muted-foreground text-[11px]">
                {t(state === "current" ? "account.ladder.here" : "account.ladder.next")}
            </span>
        </span>
    );
};

/**
 * Every rank as a ladder, highest on top: the rungs already climbed, the one the viewer stands
 * on and how far the next one is. The rail between two rungs fills up as the rating approaches
 * the upper one, so "almost there" is visible without reading a number. Somebody who is unrated
 * isn't on the ladder yet.
 */
export const RankLadder = ({ elo, className }: { elo: number | undefined; className?: string }) => {
    const { t } = useTranslation();
    const rank = elo === undefined ? undefined : rankFromElo(elo);
    const upcoming = elo === undefined ? undefined : nextRank(elo);
    const current = rank ? RANKS.indexOf(rank) : Number.NEGATIVE_INFINITY;
    const progress =
        elo !== undefined && rank && upcoming ? (elo - rank.min) / (upcoming.min - rank.min) : 1;
    // how much of the climb from a rung to the one above is behind the viewer
    const climbed: Record<Rung, number> = { reached: 1, current: progress, next: 0, ahead: 0 };

    return (
        <section className={cn("panel flex flex-col", className)}>
            <header className="px-4 pt-3.5">
                <h2 className="eyebrow">{t("account.ladder.title")}</h2>
            </header>
            <ol className="flex flex-col px-2 pt-2">
                {RANKS.map((rung, index) => {
                    const state = rungState(index, current);
                    const ceiling = RANKS[index + 1]?.min;

                    return (
                        <li
                            key={rung.name}
                            aria-current={state === "current" ? "step" : undefined}
                            style={{ order: RANKS.length - index }}
                            className={cn(
                                "relative flex h-12 items-center gap-3 rounded-lg pr-3 pl-2",
                                state === "current" && "bg-accent/70"
                            )}
                        >
                            {ceiling !== undefined && (
                                <span
                                    aria-hidden
                                    className="bg-border absolute bottom-1/2 left-[17px] h-full w-0.5"
                                >
                                    <span
                                        className="absolute inset-x-0 bottom-0 transition-[height] duration-700"
                                        style={{
                                            height: `${climbed[state] * 100}%`,
                                            backgroundColor: rung.color,
                                        }}
                                    />
                                </span>
                            )}
                            <Marker state={state} color={rung.color} />
                            <span
                                className={cn(
                                    "flex min-w-0 flex-1 flex-col leading-tight",
                                    state === "ahead" && "opacity-60"
                                )}
                            >
                                <span
                                    className="truncate text-sm font-semibold"
                                    style={{ color: rankInk(rung.color) }}
                                >
                                    {t(`ranks.${rung.name}`)}
                                </span>
                                <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                                    {ceiling === undefined
                                        ? `${rung.min}+`
                                        : `${rung.min}–${ceiling - 1}`}
                                </span>
                            </span>
                            <Note state={state} elo={elo} min={rung.min} />
                        </li>
                    );
                })}
            </ol>
            <p className="text-muted-foreground mt-auto px-4 pt-2 pb-3.5 text-xs">
                {t("account.ladder.hint")}
            </p>
        </section>
    );
};
