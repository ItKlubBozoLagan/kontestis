import type { AdminContestListItem } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, GraduationCap, Trophy, Users } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { Skeleton } from "@/components/ui/skeleton";
import { manageHref } from "@/features/admin/parts";
import { useCoarseNow, useNow } from "@/hooks/useNow";
import { clockState, formatClock, urgencyBar } from "@/lib/clock";
import { contestEnd, contestPhase } from "@/lib/contest";
import { formatDateTime, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

const SOON_MS = 7 * 86_400_000;
const MAX_UPCOMING = 4;

/**
 * Ticking time to the next phase change — and, for a live contest, the elapsed share as a
 * hairline — isolated so the list itself does not re-render every second.
 */
const Clock = ({ contest }: { contest: AdminContestListItem }) => {
    const { t } = useTranslation();
    const clock = clockState(contest, useNow());

    if (clock.phase !== "running")
        return (
            <span
                className="text-partial w-24 shrink-0 text-right font-mono text-xs whitespace-nowrap tabular-nums"
                title={formatDateTime(contest.start_time)}
            >
                {t("admin.liveNow.in", {
                    time:
                        clock.remaining > 86_400_000
                            ? formatDuration(clock.remaining)
                            : formatClock(clock.remaining),
                })}
            </span>
        );

    return (
        <>
            <span className="text-ok w-24 shrink-0 text-right font-mono text-sm font-semibold tabular-nums">
                {formatClock(clock.remaining)}
            </span>
            <span className="absolute inset-x-0 bottom-0 h-0.5">
                <span
                    className={cn("block h-full", urgencyBar[clock.urgency])}
                    style={{ width: `${Math.min(100, clock.progress * 100)}%` }}
                />
            </span>
        </>
    );
};

const Row = ({ contest, live }: { contest: AdminContestListItem; live: boolean }) => {
    const { t } = useTranslation();

    return (
        <Link
            to={manageHref(contest)}
            className="hover:bg-muted/50 focus-visible:ring-ring group relative flex items-center gap-3 px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
            <span
                className={cn(
                    "size-2 shrink-0 rounded-full",
                    live ? "bg-ok animate-breathe" : "bg-partial"
                )}
            />
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{contest.name}</span>
                    {contest.official && (
                        <Trophy
                            className="text-gold size-3.5 shrink-0"
                            aria-label={t("admin.contests.flags.official")}
                        />
                    )}
                    {contest.exam && (
                        <GraduationCap
                            className="text-muted-foreground size-4 shrink-0"
                            aria-label={t("admin.contests.flags.exam")}
                        />
                    )}
                </span>
                <span className="text-muted-foreground truncate text-xs">
                    {contest.organisation_name}
                </span>
            </span>
            <span
                className="text-muted-foreground flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums"
                title={t("admin.contests.participants", { count: contest.member_count })}
            >
                <Users className="size-3.5" />
                {contest.member_count}
            </span>
            <Clock contest={contest} />
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};

/**
 * What is at stake right now: the contests running anywhere on the site and the ones about to
 * start, each a link into its workspace. The thing to look at before restarting anything.
 */
export const LiveNow = () => {
    const { t } = useTranslation();
    const now = useCoarseNow();
    const { data: contests } = useQuery(contestQueries.adminAll());

    const { live, upcoming } = useMemo(() => {
        const all = contests ?? [];

        return {
            live: all
                .filter((contest) => contestPhase(contest, now) === "running")
                .sort((a, b) => contestEnd(a) - contestEnd(b)),
            upcoming: all
                .filter(
                    (contest) =>
                        contestPhase(contest, now) === "upcoming" &&
                        contest.start_time.getTime() - now < SOON_MS
                )
                .sort((a, b) => a.start_time.getTime() - b.start_time.getTime())
                .slice(0, MAX_UPCOMING),
        };
    }, [contests, now]);

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center justify-between px-1">
                <h2
                    className={cn(
                        "eyebrow flex items-center gap-1.5",
                        live.length > 0 && "text-ok"
                    )}
                >
                    {live.length > 0 && (
                        <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                    )}
                    {t("admin.liveNow.title", { count: live.length })}
                </h2>
                <Link
                    to="/admin/contests"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("admin.liveNow.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </div>
            {!contests ? (
                <Skeleton className="h-28 w-full rounded-xl" />
            ) : live.length + upcoming.length === 0 ? (
                <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-8 text-center text-sm">
                    {t("admin.liveNow.quiet")}
                </p>
            ) : (
                <div
                    className={cn(
                        "panel divide-y overflow-hidden",
                        live.length > 0 && "border-ok/40"
                    )}
                >
                    {live.map((contest) => (
                        <Row key={contest.id.toString()} contest={contest} live />
                    ))}
                    {upcoming.map((contest) => (
                        <Row key={contest.id.toString()} contest={contest} live={false} />
                    ))}
                </div>
            )}
        </section>
    );
};
