import type { ContestWithPermissions, ProblemSummary } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ChevronRight, Library, Settings2, Trophy } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { useCurrentOrganisationMembership } from "@/api/organisations";
import { problemQueries } from "@/api/problems";
import { statsQueries } from "@/api/stats";
import { SubmissionActivity } from "@/components/charts/SubmissionActivity";
import { Ring } from "@/components/common/Ring";
import { JoinContestDialog } from "@/components/contest/JoinContestDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { problemStatus, scoreRatio, statusText, statusVar } from "@/features/arena/model";
import { ContestRow } from "@/features/contests/ContestRow";
import { useMyPoints } from "@/features/contests/ContestsPage";
import { RegisterButton } from "@/features/contests/RegisterButton";
import { useCanManage } from "@/features/contests/useCanManage";
import { SiteAlerts } from "@/features/dashboard/SiteAlerts";
import { useCoarseNow } from "@/hooks/useNow";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatClock, urgencyBar, urgencyText, useContestClock } from "@/lib/clock";
import { contestEnd, contestPhase } from "@/lib/contest";
import { formatDateTime, formatPercent, formatSeconds } from "@/lib/format";
import { memberElo, nextRank, rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

const FocusClock = ({ contest }: { contest: ContestWithPermissions }) => {
    const { t } = useTranslation();
    const clock = useContestClock(contest);

    return (
        <div className="flex flex-col gap-1 md:items-end">
            <span className="eyebrow">{t(`contests.clock.${clock.phase}`)}</span>
            <span
                role="timer"
                className={cn(
                    "font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl",
                    urgencyText[clock.urgency]
                )}
            >
                {formatClock(clock.remaining)}
            </span>
        </div>
    );
};

const FocusProgress = ({ contest }: { contest: ContestWithPermissions }) => {
    const clock = useContestClock(contest);

    if (clock.phase !== "running") return null;

    return (
        <div className="bg-muted relative h-1">
            <div
                className={cn(
                    "h-full transition-[width] duration-1000 ease-linear",
                    urgencyBar[clock.urgency]
                )}
                style={{ width: `${Math.min(100, clock.progress * 100)}%` }}
            />
        </div>
    );
};

/** Next to the main action: the organiser's way into the workspace, or the viewer's registration. */
const FocusRole = ({ contest, manages }: { contest: ContestWithPermissions; manages: boolean }) => {
    const { t } = useTranslation();

    if (manages)
        return (
            <Button asChild variant="outline">
                <Link to={`/management/${contest.id}`}>
                    <Settings2 />
                    {t("home.focus.workspace")}
                </Link>
            </Button>
        );

    if (contest.registered)
        return (
            <span className="text-muted-foreground flex items-center gap-1.5 px-1 text-sm">
                <CheckCircle2 className="text-ok size-4" />
                {t("contests.table.registered")}
            </span>
        );

    return <RegisterButton contest={contest} size="default" />;
};

/**
 * The one thing that matters right now: the contest that is live, else the next one, else an
 * invitation to practise. Everything else on the page is secondary to this card.
 */
const Focus = ({
    live,
    next,
    points,
    practice,
}: {
    live?: ContestWithPermissions;
    next?: ContestWithPermissions;
    points: Map<string, number>;
    practice?: ProblemSummary;
}) => {
    const { t } = useTranslation();
    const canManage = useCanManage();
    const contest = live ?? next;

    if (!contest)
        return (
            <section className="panel dot-grid flex flex-col items-start gap-4 p-6 sm:p-8">
                <div className="flex flex-col gap-1.5">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                        {t("home.focus.quietTitle")}
                    </h2>
                    <p className="text-muted-foreground max-w-prose text-sm">
                        {t("home.focus.quietHint")}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {practice && (
                        <Button asChild>
                            <Link to={`/problem/${practice.id}`}>
                                <span className="max-w-56 truncate">
                                    {t("home.focus.resume", { title: practice.title })}
                                </span>
                                <ArrowRight />
                            </Link>
                        </Button>
                    )}
                    <Button asChild variant="outline">
                        <Link to="/problems">
                            <Library />
                            {t("home.focus.archive")}
                        </Link>
                    </Button>
                    <JoinContestDialog variant="outline" />
                </div>
            </section>
        );

    const isLive = contest === live;
    const myPoints = points.get(contest.id.toString());

    return (
        <section className={cn("panel relative overflow-hidden", isLive && "border-ok/40")}>
            <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_65%)]" />
            <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <div className="flex min-w-0 flex-col gap-3">
                    <span
                        className={cn(
                            "flex h-6 w-fit items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
                            isLive
                                ? "border-ok/40 bg-ok/12 text-ok"
                                : "border-partial/40 bg-partial/12 text-partial"
                        )}
                    >
                        {isLive && <span className="bg-ok animate-breathe size-1.5 rounded-full" />}
                        {t(isLive ? "home.focus.live" : "home.focus.next")}
                    </span>
                    <h2 className="text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">
                        {contest.name}
                    </h2>
                    <p className="text-muted-foreground font-mono text-xs sm:text-sm">
                        {isLive
                            ? t("contests.clock.endsAt", {
                                  time: formatDateTime(new Date(contestEnd(contest))),
                              })
                            : t("contests.clock.startsAt", {
                                  time: formatDateTime(contest.start_time),
                              })}
                        {" · "}
                        {formatSeconds(contest.duration_seconds)}
                        {isLive && myPoints !== undefined && (
                            <>
                                {" · "}
                                <span className="text-foreground font-semibold">
                                    {t("home.focus.score", { points: myPoints })}
                                </span>
                            </>
                        )}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        {isLive ? (
                            <Button asChild size="lg">
                                <Link to={`/contest/${contest.id}`}>
                                    {t("home.focus.enter")}
                                    <ArrowRight />
                                </Link>
                            </Button>
                        ) : (
                            <Button asChild variant={contest.registered ? "default" : "outline"}>
                                <Link to={`/contest/${contest.id}`}>
                                    {t("home.focus.briefing")}
                                    <ArrowRight />
                                </Link>
                            </Button>
                        )}
                        <FocusRole contest={contest} manages={canManage(contest)} />
                    </div>
                </div>
                <FocusClock contest={contest} />
            </div>
            <FocusProgress contest={contest} />
        </section>
    );
};

const isSolved = (problem: ProblemSummary) =>
    problem.best_score !== null && problem.score > 0 && problem.best_score >= problem.score;

const Tile = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="panel flex flex-col gap-3 p-4">
        <span className="eyebrow">{label}</span>
        {children}
    </div>
);

const Rating = ({ elo }: { elo: number }) => {
    const { t } = useTranslation();
    const rank = rankFromElo(elo);
    const upcoming = nextRank(elo);
    const progress = upcoming ? (elo - rank.min) / (upcoming.min - rank.min) : 1;

    return (
        <>
            <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl leading-none font-semibold tabular-nums">
                    {elo}
                </span>
                <span className="text-sm font-medium" style={{ color: rank.color }}>
                    {t(`ranks.${rank.name}`)}
                </span>
            </div>
            <div className="flex flex-col gap-1.5">
                <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                    <div
                        className="h-full rounded-full"
                        style={{
                            width: `${progress * 100}%`,
                            background: rank.color,
                        }}
                    />
                </div>
                <span className="text-muted-foreground text-xs">
                    {upcoming
                        ? t("home.stats.toNext", {
                              points: upcoming.min - elo,
                              rank: t(`ranks.${upcoming.name}`),
                          })
                        : t("home.stats.topRank")}
                </span>
            </div>
        </>
    );
};

const Stats = ({ problems }: { problems: ProblemSummary[] | undefined }) => {
    const { t } = useTranslation();
    const { data: overview } = useQuery(statsQueries.overview());
    // the same rule as the problem archive (best score reaches the maximum), so the two agree
    const solved = problems?.filter(isSolved).length;
    const { data: membership } = useCurrentOrganisationMembership();
    const elo = memberElo(membership);

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            <Tile label={t("home.stats.rating")}>
                {elo === undefined ? (
                    membership !== undefined && (
                        <>
                            <span className="text-muted-foreground text-2xl leading-none font-semibold">
                                {t("ranks.unrated")}
                            </span>
                            <span className="text-muted-foreground text-xs">
                                {t("home.stats.unrated")}
                            </span>
                        </>
                    )
                ) : (
                    <Rating elo={elo} />
                )}
            </Tile>
            <Tile label={t("home.stats.solved")}>
                {problems && solved !== undefined ? (
                    <div className="flex items-center gap-3.5">
                        <Ring
                            ratio={problems.length > 0 ? solved / problems.length : 0}
                            size={56}
                            stroke={6}
                            color="var(--ok)"
                        />
                        <div className="flex flex-col">
                            <span className="font-mono text-3xl leading-none font-semibold tabular-nums">
                                {solved}
                                <span className="text-muted-foreground text-base font-normal">
                                    {" / "}
                                    {problems.length}
                                </span>
                            </span>
                            <span className="text-muted-foreground mt-1.5 text-xs">
                                {t("home.stats.problems")}
                            </span>
                        </div>
                    </div>
                ) : (
                    <Skeleton className="h-14 w-full" />
                )}
            </Tile>
            <Tile label={t("home.stats.accuracy")}>
                {overview ? (
                    <>
                        <span className="font-mono text-3xl leading-none font-semibold tabular-nums">
                            {overview.submissions > 0
                                ? formatPercent(
                                      overview.accepted_submissions / overview.submissions
                                  )
                                : "–"}
                        </span>
                        <div className="flex flex-col gap-1.5">
                            <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                                <div
                                    className="bg-primary h-full rounded-full"
                                    style={{
                                        width: `${
                                            overview.submissions > 0
                                                ? (overview.accepted_submissions /
                                                      overview.submissions) *
                                                  100
                                                : 0
                                        }%`,
                                    }}
                                />
                            </div>
                            <span className="text-muted-foreground text-xs">
                                {t("home.stats.submissions", { count: overview.submissions })}
                            </span>
                        </div>
                    </>
                ) : (
                    <Skeleton className="h-14 w-full" />
                )}
            </Tile>
        </div>
    );
};

const byNewest = (a: ProblemSummary, b: ProblemSummary) =>
    b.contest_start_time.getTime() - a.contest_start_time.getTime();

/** Started-but-unsolved problems first (newest contest first), then untouched ones. */
const pickPractice = (problems: ProblemSummary[], now: number) => {
    const finished = problems.filter(
        (problem) =>
            problem.score > 0 &&
            contestPhase(
                {
                    start_time: problem.contest_start_time,
                    duration_seconds: problem.contest_duration_seconds,
                },
                now
            ) === "finished"
    );

    return [
        ...finished.filter((problem) => problem.attempts > 0 && !isSolved(problem)).sort(byNewest),
        ...finished.filter((problem) => problem.attempts === 0).sort(byNewest),
    ].slice(0, 5);
};

const Practice = ({ problems, pending }: { problems: ProblemSummary[]; pending: boolean }) => {
    const { t } = useTranslation();

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center justify-between px-1">
                <h2 className="eyebrow">{t("home.practice.title")}</h2>
                <Link
                    to="/problems"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("dashboard.practice.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </div>
            {pending ? (
                <Skeleton className="h-64 w-full rounded-xl" />
            ) : problems.length === 0 ? (
                <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-10 text-center text-sm">
                    {t("dashboard.practice.fallback")}
                </p>
            ) : (
                <ol className="panel divide-y overflow-hidden">
                    {problems.map((problem) => {
                        const status = problemStatus(
                            problem.best_score ?? undefined,
                            problem.score
                        );

                        return (
                            <li key={problem.id.toString()}>
                                <Link
                                    to={`/problem/${problem.id}`}
                                    className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                                >
                                    <Ring
                                        ratio={scoreRatio(problem.best_score, problem.score)}
                                        size={30}
                                        stroke={3.5}
                                        color={statusVar[status]}
                                    />
                                    <span className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate font-medium">
                                            {problem.title}
                                        </span>
                                        <span className="text-muted-foreground truncate text-xs">
                                            {problem.contest_name}
                                        </span>
                                    </span>
                                    <span className="font-mono text-sm tabular-nums">
                                        <span className={cn("font-semibold", statusText[status])}>
                                            {problem.best_score ?? "–"}
                                        </span>
                                        <span className="text-muted-foreground">
                                            /{problem.score}
                                        </span>
                                    </span>
                                    <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
};

/**
 * Home answers three questions in order: what should I do right now (the focus card), how am I
 * doing (rating, solved, accuracy) and where was I (unfinished problems, recent contests).
 */
export const DashboardPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const now = useCoarseNow();
    const { data: contests } = useSuspenseQuery(contestQueries.all());
    const { data: problems, isPending: problemsPending } = useQuery(problemQueries.summaries());
    const points = useMyPoints();

    usePageTitle();

    const { live, upcoming, recent } = useMemo(() => {
        const running = contests
            .filter((contest) => contestPhase(contest, now) === "running")
            // the viewer's own contests first, then whichever ends soonest
            .sort(
                (a, b) =>
                    Number(b.registered) - Number(a.registered) || contestEnd(a) - contestEnd(b)
            );
        const upcoming = contests
            .filter((contest) => contestPhase(contest, now) === "upcoming")
            .sort((a, b) => a.start_time.getTime() - b.start_time.getTime());
        const recent = contests
            .filter((contest) => contestPhase(contest, now) === "finished")
            .sort((a, b) => b.start_time.getTime() - a.start_time.getTime())
            .slice(0, 4);

        return { live: running, upcoming, recent };
    }, [contests, now]);

    const practice = useMemo(() => pickPractice(problems ?? [], now), [problems, now]);
    const focus = live[0] ?? upcoming[0];
    const others = [...live, ...upcoming].filter((contest) => contest !== focus).slice(0, 4);
    const hour = new Date(now).getHours();
    const greeting = hour < 5 || hour >= 18 ? "evening" : hour < 12 ? "morning" : "afternoon";

    return (
        <div className="animate-rise mx-auto flex w-full max-w-[1040px] flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    {t(`home.greeting.${greeting}`, { name: user.full_name.split(" ")[0] })}
                </h1>
                {focus && <JoinContestDialog variant="outline" />}
            </header>

            <SiteAlerts />

            <Focus live={live[0]} next={upcoming[0]} points={points} practice={practice[0]} />

            {others.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{t("home.also")}</h2>
                    <div className="panel divide-y overflow-hidden">
                        {others.map((contest) => (
                            <ContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase={contestPhase(contest, now)}
                            />
                        ))}
                    </div>
                </section>
            )}

            <Stats problems={problems} />

            <div className="grid gap-6 lg:grid-cols-2">
                <Practice problems={practice} pending={problemsPending} />
                <section className="flex min-w-0 flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                        <h2 className="eyebrow flex items-center gap-1.5">
                            <Trophy className="size-3.5" />
                            {t("home.recent")}
                        </h2>
                        <Link
                            to="/contests"
                            className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                        >
                            {t("dashboard.next.all")}
                            <ChevronRight className="size-3.5" />
                        </Link>
                    </div>
                    {recent.length === 0 ? (
                        <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-10 text-center text-sm">
                            {t("season.empty")}
                        </p>
                    ) : (
                        <div className="panel divide-y overflow-hidden">
                            {recent.map((contest) => (
                                <ContestRow
                                    key={contest.id.toString()}
                                    contest={contest}
                                    phase="finished"
                                    points={points.get(contest.id.toString())}
                                />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <SubmissionActivity className="panel" />
        </div>
    );
};
