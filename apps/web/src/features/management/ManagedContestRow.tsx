import type { ContestWithPermissions } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import {
    ChevronRight,
    GraduationCap,
    Lock,
    MessageCircleQuestion,
    Trophy,
    Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { needsReply } from "@/features/management/shared/questions";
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

const DAY = 86_400_000;

/** A start that is days away is said in its two largest units ("4d 15h"), not to the second. */
const untilStart = (millis: number) =>
    millis > DAY ? formatDuration(millis).split(" ").slice(0, 2).join(" ") : formatClock(millis);

/** Ticking "ends in 1:02:03" / "starts in 2d 4h" label, isolated so a list doesn't re-render. */
const Countdown = ({ contest }: { contest: ContestWithPermissions }) => {
    const { t } = useTranslation();
    const clock = clockState(contest, useNow());

    if (clock.phase === "finished") return null;

    return (
        <span className={clock.phase === "running" ? "text-ok" : "text-partial"}>
            {clock.phase === "running"
                ? t("phases.endsIn", { time: formatClock(clock.remaining) })
                : t("phases.startsIn", { time: untilStart(clock.remaining) })}
        </span>
    );
};

/**
 * What needs the organiser before they even open the contest: how many people are in and, while
 * it runs, how many questions are waiting. Only mounted for live and upcoming rows, so the list
 * costs a couple of requests, not one per contest ever held.
 */
const Signals = ({ contest, phase }: { contest: ContestWithPermissions; phase: ContestPhase }) => {
    const { t } = useTranslation();
    const { data: members } = useQuery(contestQueries.leaderboard(contest.id));
    const { data: threads } = useQuery({
        ...contestQueries.questions(contest.id),
        enabled: phase === "running",
    });
    const waiting = threads?.filter(needsReply).length ?? 0;

    return (
        <span className="flex shrink-0 items-center gap-2.5 text-xs">
            {waiting > 0 && (
                <span
                    title={t("management.page.waiting", { count: waiting })}
                    className="border-partial/40 bg-partial/12 text-partial flex h-5 items-center gap-1 rounded-full border px-1.5 font-mono font-semibold tabular-nums"
                >
                    <MessageCircleQuestion className="size-3" />
                    {waiting}
                </span>
            )}
            {members && (
                <span
                    title={t("management.page.participants", { count: members.length })}
                    className="text-muted-foreground flex items-center gap-1 font-mono tabular-nums"
                >
                    <Users className="size-3.5" />
                    {members.length}
                </span>
            )}
        </span>
    );
};

const Flag = ({ children }: { children: ReactNode }) => (
    <span className="text-muted-foreground flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-medium">
        {children}
    </span>
);

/**
 * One contest on the organiser's timeline. Same calendar-leaf row as the contestant's list, but
 * it answers an organiser's questions — how it is set up (exam, official, private) and, for a
 * contest that is live or coming up, who is in and what is waiting — and opens the workspace.
 */
export const ManagedContestRow = ({
    contest,
    phase,
}: {
    contest: ContestWithPermissions;
    phase: ContestPhase;
}) => {
    const { t, i18n } = useTranslation();

    return (
        <Link
            to={`/management/${contest.id}/overview`}
            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset sm:gap-4"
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
                    {/* on narrow screens the flags shrink to icons next to the name */}
                    <span className="flex shrink-0 items-center gap-1.5 md:hidden">
                        {contest.official && (
                            <Trophy
                                className="text-gold size-3.5"
                                aria-label={t("management.page.flags.official")}
                            />
                        )}
                        {contest.exam && (
                            <GraduationCap
                                className="text-muted-foreground size-4"
                                aria-label={t("management.page.flags.exam")}
                            />
                        )}
                        {!contest.public && (
                            <Lock
                                className="text-muted-foreground size-3.5"
                                aria-label={t("management.page.flags.private")}
                            />
                        )}
                    </span>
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
            {phase !== "finished" && <Signals contest={contest} phase={phase} />}
            <span className="hidden shrink-0 items-center gap-1.5 md:flex">
                {contest.exam && (
                    <Flag>
                        <GraduationCap className="size-3" />
                        {t("management.page.flags.exam")}
                    </Flag>
                )}
                {contest.official && (
                    <Flag>
                        <Trophy className="text-gold size-3" />
                        {t("management.page.flags.official")}
                    </Flag>
                )}
                <Flag>
                    {!contest.public && <Lock className="size-3" />}
                    {t(
                        contest.public
                            ? "management.page.flags.public"
                            : "management.page.flags.private"
                    )}
                </Flag>
            </span>
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};
