import type { ContestWithPermissions } from "@kontestis/models";
import { CheckCircle2, ChevronRight, GraduationCap, Lock, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCanManage } from "@/features/contests/useCanManage";
import { useNow } from "@/hooks/useNow";
import { clockState, formatClock } from "@/lib/clock";
import { type ContestPhase } from "@/lib/contest";
import {
    formatDay,
    formatDuration,
    formatMonthShort,
    formatSeconds,
    formatTime,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** Ticking "ends in 1:02:03" / "starts in 2d 4h" label, isolated so a list doesn't re-render. */
const Countdown = ({ contest }: { contest: ContestWithPermissions }) => {
    const { t } = useTranslation();
    const clock = clockState(contest, useNow());

    if (clock.phase === "finished") return null;

    return (
        <span className={clock.phase === "running" ? "text-ok" : "text-partial"}>
            {clock.phase === "running"
                ? t("phases.endsIn", { time: formatClock(clock.remaining) })
                : t("phases.startsIn", {
                      time:
                          clock.remaining > 86_400_000
                              ? formatDuration(clock.remaining)
                              : formatClock(clock.remaining),
                  })}
        </span>
    );
};

/**
 * One contest on a timeline: the date as a calendar leaf, then what it is and — depending on
 * its phase — the countdown, whether the viewer is in, or how they did.
 */
export const ContestRow = ({
    contest,
    phase,
    points,
}: {
    contest: ContestWithPermissions;
    phase: ContestPhase;
    /** The viewer's total in this contest, when they took part. */
    points?: number;
}) => {
    const { t, i18n } = useTranslation();
    const manages = useCanManage()(contest);

    return (
        <Link
            to={`/contest/${contest.id}`}
            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-4 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
            <span
                className={cn(
                    "flex w-11 shrink-0 flex-col items-center rounded-lg border py-1 leading-tight",
                    phase === "running" && "border-ok/40 bg-ok/10",
                    phase === "upcoming" && "border-partial/40 bg-partial/10"
                )}
            >
                <span className="text-muted-foreground text-[10px] font-medium uppercase">
                    {formatMonthShort(contest.start_time, i18n.language)}
                </span>
                <span className="font-mono text-base font-semibold tabular-nums">
                    {formatDay(contest.start_time)}
                </span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-medium">{contest.name}</span>
                    {contest.official && (
                        <Trophy
                            className="text-gold size-3.5 shrink-0"
                            aria-label={t("contests.table.official")}
                        />
                    )}
                    {contest.exam && (
                        <GraduationCap
                            className="text-muted-foreground size-4 shrink-0"
                            aria-label={t("contests.table.exam")}
                        />
                    )}
                    {!contest.public && (
                        <Lock
                            className="text-muted-foreground size-3.5 shrink-0"
                            aria-label={t("contests.table.private")}
                        />
                    )}
                </span>
                <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 font-mono text-xs">
                    <span>{formatTime(contest.start_time)}</span>
                    <span>·</span>
                    <span>{formatSeconds(contest.duration_seconds)}</span>
                    {phase !== "finished" && (
                        <>
                            <span>·</span>
                            <Countdown contest={contest} />
                        </>
                    )}
                </span>
            </span>
            {phase === "finished" ? (
                points !== undefined && (
                    <span className="shrink-0 font-mono text-sm tabular-nums">
                        <span className="font-semibold">{points}</span>
                        <span className="text-muted-foreground"> {t("season.points")}</span>
                    </span>
                )
            ) : contest.registered ? (
                <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
                    <CheckCircle2 className="text-ok size-3.5" />
                    <span className="sr-only sm:not-sr-only">{t("contests.table.registered")}</span>
                </span>
            ) : (
                <span
                    className={cn(
                        "shrink-0 text-xs font-medium",
                        manages ? "text-muted-foreground" : "text-primary"
                    )}
                >
                    {t(manages ? "season.organiser" : "contests.table.register")}
                </span>
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};
