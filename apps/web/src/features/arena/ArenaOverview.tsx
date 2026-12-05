import { useQuery } from "@tanstack/react-query";
import {
    ArrowRight,
    CheckCircle2,
    ChevronRight,
    GraduationCap,
    Megaphone,
    MessageCircleQuestion,
    Settings2,
    Trophy,
} from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { TagBadge } from "@/components/badges/TagBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type Arena, useArena } from "@/features/arena/context";
import {
    problemLetter,
    problemStatus,
    scoreRatio,
    statusFill,
    statusText,
} from "@/features/arena/model";
import { rankMembers } from "@/features/arena/standings";
import { useInbox } from "@/features/arena/useInbox";
import { RegisterButton } from "@/features/contests/RegisterButton";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatClock, urgencyText, useContestClock } from "@/lib/clock";
import { contestEnd } from "@/lib/contest";
import { formatDateTime, formatSeconds } from "@/lib/format";
import { cn } from "@/lib/utils";

const tileTone = {
    unattempted: "bg-secondary text-foreground",
    zero: "bg-bad/12 text-bad",
    partial: "bg-partial/12 text-partial",
    full: "bg-ok/15 text-ok",
};

/** The leaderboard as the viewer may see it (empty while hidden), and their own row. */
const useStanding = ({ contest, phase, access }: Arena) => {
    const user = useCurrentUser();
    const visible =
        phase !== "upcoming" &&
        (!contest.exam || access.canViewPrivate) &&
        (phase === "finished" || access.canViewPrivate || contest.show_leaderboard_during_contest);
    const { data: members } = useQuery({
        ...contestQueries.leaderboard(contest.id, false),
        enabled: visible,
        refetchInterval: phase === "running" ? 30_000 : false,
    });
    const rows = useMemo(() => rankMembers(members ?? []), [members]);

    return { visible, rows, me: rows.find((row) => row.user_id === user.id), userId: user.id };
};

const BigClock = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const clock = useContestClock(arena.contest);
    const { me, rows } = useStanding(arena);

    // once it is over the interesting number is no longer the time but how it went
    if (clock.phase === "finished" && me)
        return (
            <div className="flex flex-col gap-1 md:items-end">
                <span className="eyebrow">{t("arena.overview.finalPlace")}</span>
                <span className="font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl">
                    #{me.place}
                </span>
                <span className="text-muted-foreground text-sm">
                    {t("arena.overview.ofContestants", { count: rows.length })}
                </span>
            </div>
        );

    return (
        <div className="flex flex-col gap-1 md:items-end">
            <span className="eyebrow">{t(`contests.clock.${clock.phase}`)}</span>
            {clock.phase === "finished" ? (
                <span className="font-mono text-2xl font-semibold tabular-nums">
                    {formatDateTime(new Date(clock.end))}
                </span>
            ) : (
                <span
                    role="timer"
                    className={cn(
                        "font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl",
                        urgencyText[clock.urgency]
                    )}
                >
                    {formatClock(clock.remaining)}
                </span>
            )}
        </div>
    );
};

/** The viewer's points as one bar, each problem a segment sized by what it is worth. */
const ScoreStrip = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const { problems, scores, total, max } = arena;
    const solved = problems.filter(
        (problem) => (scores[problem.id.toString()] ?? 0) >= problem.score
    ).length;

    return (
        <div className="relative flex flex-col gap-2.5 border-t px-6 py-4 sm:px-8">
            <div className="flex items-baseline justify-between gap-4">
                <span className="flex items-baseline gap-2">
                    <span className="eyebrow">{t("contests.view.totalScore")}</span>
                    <span className="font-mono text-xl font-semibold tabular-nums">
                        {total}
                        <span className="text-muted-foreground text-sm font-normal"> / {max}</span>
                    </span>
                </span>
                <span className="text-muted-foreground text-sm">
                    {t("arena.overview.solved", { solved, total: problems.length })}
                </span>
            </div>
            <div className="-my-1.5 flex gap-1">
                {problems.map((problem, index) => {
                    const score = scores[problem.id.toString()];
                    const status = problemStatus(score, problem.score);

                    const label = t("arena.tile", {
                        letter: problemLetter(index),
                        title: problem.title,
                        score: score ?? 0,
                        max: problem.score,
                        status: t(`arena.status.${status}`),
                    });

                    // empty track: not attempted · outlined track: attempted, no points yet ·
                    // partly or completely filled: points
                    return (
                        <Link
                            key={problem.id.toString()}
                            to={`/problem/${problem.id}`}
                            title={label}
                            aria-label={label}
                            style={{ flexGrow: Math.max(problem.score, 1) }}
                            className="focus-visible:ring-ring flex h-6 basis-0 items-center rounded-md outline-none focus-visible:ring-2"
                        >
                            <span
                                className={cn(
                                    "block h-2.5 w-full overflow-hidden rounded-full",
                                    status === "zero" ? "border-bad/70 border" : "bg-muted"
                                )}
                            >
                                <span
                                    className={cn(
                                        "block h-full rounded-full transition-[width] duration-700",
                                        statusFill[status]
                                    )}
                                    style={{
                                        width:
                                            status === "zero"
                                                ? 0
                                                : `${scoreRatio(score, problem.score) * 100}%`,
                                    }}
                                />
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
};

const Place = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const { contest, phase } = arena;
    const { visible, rows, me, userId } = useStanding(arena);

    if (!visible || rows.length === 0) return null;

    const leaders = rows.slice(0, 3);

    return (
        <section className="panel flex flex-col">
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5">
                <h2 className="eyebrow">
                    {phase === "finished"
                        ? t("contests.leaderboard.finished")
                        : t("contests.leaderboard.running")}
                </h2>
                <Link
                    to={`/contest/${contest.id}/standings`}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("arena.overview.fullStandings")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </header>
            {me && phase !== "finished" && (
                <div className="flex items-baseline gap-2 px-4 pt-2">
                    <span className="font-mono text-3xl font-semibold tabular-nums">
                        #{me.place}
                    </span>
                    <span className="text-muted-foreground text-sm">
                        {t("arena.overview.ofContestants", { count: rows.length })}
                    </span>
                </div>
            )}
            <ol className="flex flex-col px-2 py-2">
                {leaders.map((row) => (
                    <li
                        key={row.id.toString()}
                        className={cn(
                            "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm",
                            row.user_id === userId && "bg-accent/70"
                        )}
                    >
                        <span className="text-muted-foreground w-4 font-mono text-xs tabular-nums">
                            {row.place}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{row.full_name}</span>
                        <span className="font-mono text-xs font-semibold tabular-nums">
                            {row.total}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
};

const Notices = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const inbox = useInbox(arena);
    const { contest, access } = arena;
    const waiting = inbox.unreadThreads.length;

    if (inbox.announcements.length === 0 && !access.isRegistered && !inbox.canViewQuestions)
        return null;

    return (
        <section className="panel flex flex-col gap-3 p-4">
            <header className="flex items-center justify-between gap-2">
                <h2 className="eyebrow flex items-center gap-1.5">
                    <Megaphone className="size-3.5" />
                    {t("contests.announcements.title")}
                </h2>
                <Link
                    to={`/contest/${contest.id}/inbox`}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("arena.tabs.inbox")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </header>
            {inbox.announcements.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("contests.announcements.empty")}</p>
            ) : (
                <ol className="flex flex-col gap-2.5">
                    {inbox.announcements.slice(0, 3).map((announcement) => (
                        <li
                            key={announcement.id.toString()}
                            className="border-partial/60 line-clamp-4 border-l-2 pl-3 text-sm break-words whitespace-pre-line"
                        >
                            {announcement.message}
                        </li>
                    ))}
                </ol>
            )}
            {(access.isRegistered || inbox.canViewQuestions) && (
                <Button variant="outline" size="sm" asChild className="justify-start">
                    <Link to={`/contest/${contest.id}/inbox`}>
                        <MessageCircleQuestion />
                        {arena.phase === "running" && access.isRegistered
                            ? t("arena.overview.ask")
                            : t("contests.questions.title")}
                        {waiting > 0 && (
                            <span className="bg-primary text-primary-foreground ml-auto rounded-full px-1.5 font-mono text-[10px] font-bold">
                                {waiting}
                            </span>
                        )}
                    </Link>
                </Button>
            )}
        </section>
    );
};

const ProblemBoard = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const { contest, phase, problems, problemsPending, scores, finals, access } = arena;

    if (problemsPending) return <Skeleton className="h-64 w-full rounded-xl" />;

    if (problems.length === 0)
        return (
            <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
                <span className="text-foreground text-base font-medium">
                    {phase === "upcoming"
                        ? t(contest.exam ? "contests.exam.notStarted" : "contests.view.notStarted")
                        : t("contests.view.noProblems")}
                </span>
                {phase === "upcoming" && (
                    <span className="max-w-sm text-sm">{t("arena.overview.stayHere")}</span>
                )}
            </div>
        );

    return (
        <ol className="panel divide-y overflow-hidden">
            {problems.map((problem, index) => {
                const key = problem.id.toString();
                const score = scores[key];
                const status = problemStatus(score, problem.score);
                const final = finals.get(key);

                return (
                    <li key={key}>
                        <Link
                            to={`/problem/${key}`}
                            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3.5 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                        >
                            <span
                                className={cn(
                                    "flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-semibold",
                                    contest.exam
                                        ? final
                                            ? "bg-primary/12 text-primary"
                                            : tileTone.unattempted
                                        : tileTone[status]
                                )}
                            >
                                {problemLetter(index)}
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-1">
                                <span className="truncate text-[15px] font-medium">
                                    {problem.title}
                                </span>
                                {problem.tags.length > 0 && (
                                    <span className="flex flex-wrap gap-1">
                                        {[...problem.tags].sort().map((tag) => (
                                            <TagBadge key={tag} tag={tag} />
                                        ))}
                                    </span>
                                )}
                            </span>
                            {contest.exam ? (
                                (final || access.isRegistered) && (
                                    <span
                                        className={cn(
                                            "flex shrink-0 items-center gap-1.5 text-xs",
                                            final ? "text-primary" : "text-partial"
                                        )}
                                    >
                                        {final && <CheckCircle2 className="size-3.5" />}
                                        {final
                                            ? t("contests.exam.finalPoints", {
                                                  score: final.final_score,
                                                  max: problem.score,
                                              })
                                            : t("contests.exam.noFinal")}
                                    </span>
                                )
                            ) : (
                                <span className="flex w-24 shrink-0 flex-col items-end gap-1.5">
                                    <span className="font-mono text-sm tabular-nums">
                                        <span className={cn("font-semibold", statusText[status])}>
                                            {score ?? "–"}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {" / "}
                                            {problem.score}
                                        </span>
                                    </span>
                                    <span className="bg-muted h-1 w-full overflow-hidden rounded-full">
                                        <span
                                            className={cn("block h-full", statusFill[status])}
                                            style={{
                                                width: `${scoreRatio(score, problem.score) * 100}%`,
                                            }}
                                        />
                                    </span>
                                </span>
                            )}
                            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                    </li>
                );
            })}
        </ol>
    );
};

/**
 * The contest briefing: what this contest is, how much time there is, where the viewer stands
 * and the one obvious next step. It is the landing page before, during and after the contest —
 * the same layout, with the emphasis shifting from the countdown to the score to the result.
 */
export const ArenaOverview = () => {
    const { t } = useTranslation();
    const arena = useArena();
    const { contest, phase, problems, scores, access } = arena;

    usePageTitle(contest.name);

    const nextProblem =
        problems.find((problem) => (scores[problem.id.toString()] ?? 0) < problem.score) ??
        problems[0];
    const nextIndex = nextProblem ? problems.indexOf(nextProblem) : -1;
    const allSolved =
        problems.length > 0 &&
        problems.every((problem) => (scores[problem.id.toString()] ?? 0) >= problem.score);

    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="animate-rise mx-auto flex max-w-[1120px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
                <section className="panel relative overflow-hidden">
                    <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_65%)]" />
                    <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                        <div className="flex min-w-0 flex-col gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                                <span
                                    className={cn(
                                        "flex h-6 items-center gap-1.5 rounded-full border px-2.5",
                                        phase === "running"
                                            ? "border-ok/40 bg-ok/12 text-ok"
                                            : phase === "upcoming"
                                            ? "border-partial/40 bg-partial/12 text-partial"
                                            : "text-muted-foreground"
                                    )}
                                >
                                    {phase === "running" && (
                                        <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                                    )}
                                    {t(`phases.${phase}`)}
                                </span>
                                {contest.official && (
                                    <span className="text-muted-foreground flex h-6 items-center gap-1 rounded-full border px-2.5">
                                        <Trophy className="text-gold size-3" />
                                        {t("contests.view.official")}
                                    </span>
                                )}
                                {contest.exam && (
                                    <span className="text-muted-foreground flex h-6 items-center gap-1 rounded-full border px-2.5">
                                        <GraduationCap className="size-3" />
                                        {t("contests.view.exam")}
                                    </span>
                                )}
                                {access.isRegistered && (
                                    <span className="text-muted-foreground flex h-6 items-center gap-1 rounded-full border px-2.5">
                                        <CheckCircle2 className="text-ok size-3" />
                                        {t("contests.table.registered")}
                                    </span>
                                )}
                            </div>
                            <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">
                                {contest.name}
                            </h1>
                            <p className="text-muted-foreground font-mono text-xs sm:text-sm">
                                {formatDateTime(contest.start_time)}
                                {" → "}
                                {formatDateTime(new Date(contestEnd(contest)))}
                                {" · "}
                                {formatSeconds(contest.duration_seconds)}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                {!access.isRegistered && phase !== "finished" && (
                                    <RegisterButton contest={contest} size="default" />
                                )}
                                {nextProblem && phase !== "upcoming" && (
                                    <Button
                                        asChild
                                        variant={
                                            access.isRegistered || phase === "finished"
                                                ? "default"
                                                : "outline"
                                        }
                                    >
                                        <Link to={`/problem/${nextProblem.id}`}>
                                            <span className="font-mono font-semibold">
                                                {problemLetter(nextIndex)}
                                            </span>
                                            <span className="max-w-48 truncate">
                                                {allSolved
                                                    ? t("arena.overview.review")
                                                    : nextProblem.title}
                                            </span>
                                            <ArrowRight />
                                        </Link>
                                    </Button>
                                )}
                                {access.canViewPrivate && (
                                    <Button variant="outline" asChild>
                                        <Link to={`/management/${contest.id}`}>
                                            <Settings2 />
                                            {t("contests.view.manage")}
                                        </Link>
                                    </Button>
                                )}
                            </div>
                            {!access.isRegistered && phase !== "finished" && (
                                <p className="text-muted-foreground text-sm">
                                    {t("contests.view.notRegisteredHint")}
                                </p>
                            )}
                        </div>
                        <BigClock arena={arena} />
                    </div>
                    {problems.length > 0 && !contest.exam && phase !== "upcoming" && (
                        <ScoreStrip arena={arena} />
                    )}
                </section>

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                    <section className="flex min-w-0 flex-col gap-2.5">
                        <h2 className="eyebrow px-1">
                            {contest.exam
                                ? t("contests.view.examProblems")
                                : t("contests.view.problems")}
                        </h2>
                        <ProblemBoard arena={arena} />
                    </section>
                    <aside className="flex flex-col gap-4">
                        <Place arena={arena} />
                        <Notices arena={arena} />
                    </aside>
                </div>
            </div>
        </div>
    );
};
