import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, GraduationCap, Lock, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type ContestEntry, useContestHistory } from "@/features/account/history";
import { problemStatus, scoreRatio, statusFill, statusText } from "@/features/arena/model";
import { rankMembers } from "@/features/arena/standings";
import { formatDay, formatMonthShort, formatSeconds } from "@/lib/format";
import { cn } from "@/lib/utils";

const FIRST = 6;
const STEP = 12;

const yearOf = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zagreb", year: "numeric" });

/**
 * Where the viewer finished. Read from the contest's leaderboard, which is only asked for once
 * the row is on screen and the result is final, so a long history does not fetch every board.
 */
const Placement = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const { data: members } = useQuery({
        ...contestQueries.leaderboard(contestId, false),
        staleTime: 10 * 60_000,
        retry: false,
    });
    const rows = useMemo(() => rankMembers(members ?? []), [members]);
    const me = rows.find((row) => row.user_id === user.id);

    if (!me) return null;

    return (
        <>
            <span>·</span>
            <span className="text-foreground font-medium">
                {t("account.contests.place", { place: me.place, total: rows.length })}
            </span>
        </>
    );
};

/** How it went, in the same three tones a problem has: nothing, some of it, all of it. */
const Result = ({ entry }: { entry: ContestEntry }) => {
    const { t } = useTranslation();
    const { contest, phase, points, max, staff } = entry;

    if (points === undefined || contest.exam) {
        if (staff)
            return (
                <span className="text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-medium">
                    {t("account.contests.staff")}
                </span>
            );

        if (phase === "finished")
            return contest.exam ? null : (
                <span className="text-muted-foreground shrink-0 text-xs">
                    {t("account.contests.noScore")}
                </span>
            );

        return (
            <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
                <CheckCircle2 className="text-ok size-3.5" />
                <span className="hidden sm:inline">{t("account.contests.registered")}</span>
            </span>
        );
    }

    if (!max)
        return (
            <span className="shrink-0 font-mono text-sm tabular-nums">
                <span className="font-semibold">{points}</span>
                <span className="text-muted-foreground"> {t("season.points")}</span>
            </span>
        );

    const status = problemStatus(points, max);

    return (
        <span className="flex w-24 shrink-0 flex-col items-end gap-1.5">
            <span className="font-mono text-sm tabular-nums">
                <span className={cn("font-semibold", statusText[status])}>{points}</span>
                <span className="text-muted-foreground"> / {max}</span>
            </span>
            <span className="bg-muted h-1 w-full overflow-hidden rounded-full">
                <span
                    className={cn("block h-full", statusFill[status])}
                    style={{ width: `${scoreRatio(points, max) * 100}%` }}
                />
            </span>
        </span>
    );
};

const Row = ({ entry }: { entry: ContestEntry }) => {
    const { t, i18n } = useTranslation();
    const { contest, phase, points } = entry;

    return (
        <Link
            to={`/contest/${contest.id}`}
            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3.5 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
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
                    {phase === "running" ? (
                        <span className="text-ok flex items-center gap-1.5">
                            <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                            {t("phases.running")}
                        </span>
                    ) : (
                        <span>{yearOf.format(contest.start_time)}</span>
                    )}
                    <span>·</span>
                    <span>{formatSeconds(contest.duration_seconds)}</span>
                    {phase === "finished" && !contest.exam && points !== undefined && (
                        <Placement contestId={contest.id} />
                    )}
                </span>
            </span>
            <Result entry={entry} />
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};

/**
 * The viewer's contests in this organisation with how each one went — points against what the
 * contest was worth and the final place — so the profile shows a track record, not only a
 * rating. Staff memberships are listed too, marked as such.
 */
export const ContestHistory = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const { entries, isPending } = useContestHistory();
    const [shown, setShown] = useState(FIRST);
    const rest = entries.length - shown;

    return (
        <section className={cn("flex min-w-0 flex-col gap-2", className)}>
            <div className="flex items-center justify-between px-1">
                <h2 className="eyebrow">
                    {t("account.contests.title")}
                    {entries.length > 0 && (
                        <span className="ml-1.5 opacity-70">{entries.length}</span>
                    )}
                </h2>
                <Link
                    to="/contests"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("account.contests.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </div>
            {isPending && <Skeleton className="h-64 w-full rounded-xl" />}
            {!isPending && entries.length === 0 && (
                <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center text-sm">
                    {t("account.contests.empty")}
                    <Button variant="outline" size="sm" asChild>
                        <Link to="/contests">{t("account.contests.browse")}</Link>
                    </Button>
                </div>
            )}
            {entries.length > 0 && (
                <div className="panel divide-y overflow-hidden">
                    {entries.slice(0, shown).map((entry) => (
                        <Row key={entry.contest.id.toString()} entry={entry} />
                    ))}
                </div>
            )}
            {rest > 0 && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setShown((value) => value + STEP)}
                >
                    {t("account.contests.more", { count: Math.min(STEP, rest) })}
                </Button>
            )}
        </section>
    );
};
