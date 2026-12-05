import type { Contest, ContestMemberWithInfo } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Trophy } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { managementQueries } from "@/api/extra-management";
import { Ring } from "@/components/common/Ring";
import type { StandingRow } from "@/features/arena/standings";
import { FoldedSettings } from "@/features/management/overview/ContestSettings";
import { ProblemPulse } from "@/features/management/overview/ProblemPulse";
import { FirstSolves, VerdictMix } from "@/features/management/overview/ResultPanels";
import { StandingsBoard } from "@/features/management/overview/StandingsBoard";
import {
    activityBuckets,
    firstSolves,
    reviewProgress,
    tallyProblems,
} from "@/features/management/overview/stats";
import {
    type FeedSubmission,
    useContestSubmissions,
} from "@/features/management/overview/useContestSubmissions";
import { useOverviewData } from "@/features/management/overview/useOverviewData";
import {
    ACTIVITY_BUCKETS,
    ActivityBars,
    LeadCell,
    Vital,
    vitalNumber,
    VitalStrip,
} from "@/features/management/overview/Vitals";
import { contestEnd } from "@/lib/contest";
import { formatDateTime, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The lead cell once it is over: who won, by how much, and who stood next to them. */
const Winner = ({
    contest,
    rows,
    maxScore,
}: {
    contest: Contest;
    rows: StandingRow[];
    maxScore: number;
}) => {
    const { t } = useTranslation();
    const scored = rows.filter((row) => row.total > 0);
    const winners = scored.filter((row) => row.place === 1);
    // a shared first place names (some of) the winners; otherwise the two behind the winner
    const others = winners.length > 1 ? winners.slice(0, 4) : scored.slice(1, 3);

    return (
        <LeadCell>
            <div className="relative flex items-baseline justify-between gap-3">
                <span className="eyebrow">{t("contests.clock.finished")}</span>
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                    {t("contests.clock.endedAt", {
                        time: formatDateTime(new Date(contestEnd(contest))),
                    })}
                </span>
            </div>
            {winners.length === 0 ? (
                <p className="text-muted-foreground relative text-sm">
                    {t("management.overview.results.noWinner")}
                </p>
            ) : (
                <>
                    <div className="relative flex items-center gap-3">
                        <Trophy className="text-gold size-7 shrink-0" />
                        <span className="flex min-w-0 flex-col">
                            <span className="truncate text-2xl leading-tight font-semibold tracking-tight">
                                {winners.length === 1
                                    ? winners[0].full_name
                                    : t("management.overview.results.tie", {
                                          count: winners.length,
                                      })}
                            </span>
                            <span className="font-mono text-sm tabular-nums">
                                <span className="font-semibold">{winners[0].total}</span>
                                <span className="text-muted-foreground"> / {maxScore}</span>
                            </span>
                        </span>
                    </div>
                    <ol className="text-muted-foreground relative flex min-h-4 flex-wrap gap-x-4 gap-y-0.5 text-xs">
                        {others.map((row) => (
                            <li
                                key={row.id.toString()}
                                className="flex min-w-0 items-center gap-1.5"
                            >
                                <span className="font-mono tabular-nums">{row.place}</span>
                                <span className="text-foreground max-w-40 truncate">
                                    {row.full_name}
                                </span>
                                <span className="font-mono tabular-nums">{row.total}</span>
                            </li>
                        ))}
                    </ol>
                </>
            )}
        </LeadCell>
    );
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The report's three numbers: how many really took part, how much was submitted, how it went. */
const ResultVitals = ({
    rows,
    maxScore,
    during,
    later,
    pending,
    start,
    end,
}: {
    rows: StandingRow[];
    maxScore: number;
    /** Submissions made inside the contest window. */
    during: FeedSubmission[];
    /** How many came in after the end (upsolving). */
    later: number;
    pending: boolean;
    start: number;
    end: number;
}) => {
    const { t } = useTranslation();
    const buckets = useMemo(
        () => activityBuckets(during, start, end, ACTIVITY_BUCKETS),
        [during, start, end]
    );
    // a score entry appears with the first judged submission, so this is "tried something"
    const active = rows.filter((row) => Object.keys(row.score ?? {}).length > 0);
    const idle = rows.length - active.length;
    const average = active.length > 0 ? sum(active.map((row) => row.total)) / active.length : 0;
    const perfect = rows.filter((row) => maxScore > 0 && row.total >= maxScore).length;
    const accepted = during.filter((it) => it.verdict === "accepted").length;
    const submissionsHint = [
        during.length > 0
            ? t("management.overview.results.accepted", {
                  share: formatPercent(accepted / during.length),
              })
            : t("management.overview.control.feed.empty"),
        later > 0 && t("management.overview.results.later", { count: later }),
    ]
        .filter(Boolean)
        .join(" · ");

    return (
        <>
            <Vital
                label={t("management.overview.results.tookPart")}
                hint={
                    rows.length === 0
                        ? t("management.overview.noStandings")
                        : idle === 0
                        ? t("management.overview.results.everyone")
                        : t("management.overview.results.idle", { count: idle })
                }
                className="border-r"
            >
                <Ring
                    ratio={rows.length > 0 ? active.length / rows.length : 0}
                    size={44}
                    stroke={5}
                    color="var(--ok)"
                    className="hidden sm:inline-flex"
                />
                <span className={vitalNumber}>
                    {active.length}
                    <span className="text-muted-foreground text-base font-normal">
                        {" / "}
                        {rows.length}
                    </span>
                </span>
            </Vital>
            <Vital
                label={t("management.overview.control.vitals.submissions")}
                hint={!pending && submissionsHint}
                className="border-r"
            >
                <span className={vitalNumber}>{pending ? "–" : during.length}</span>
                <ActivityBars buckets={buckets} className="hidden max-w-44 sm:flex" />
            </Vital>
            <Vital
                label={t("management.overview.results.average")}
                hint={t("management.overview.results.perfect", { count: perfect })}
            >
                <span className={vitalNumber}>
                    {Math.round(average)}
                    <span className="text-muted-foreground text-base font-normal">
                        {" / "}
                        {maxScore}
                    </span>
                </span>
            </Vital>
        </>
    );
};

/**
 * The lead cell of a finished exam. An exam has no winner and it is not over when the clock
 * stops: what its organiser needs here is how far the grading is — how many of the final
 * submissions a grader has signed off — and the way to the rest of them.
 */
const Grading = ({ contest, members }: { contest: Contest; members: ContestMemberWithInfo[] }) => {
    const { t } = useTranslation();
    const { data: finals } = useQuery(managementQueries.contestFinalSubmissions(contest.id));
    const progress = finals ? reviewProgress(finals, members) : undefined;
    const left = progress ? progress.finals - progress.reviewed : 0;
    const done = !!progress && progress.finals > 0 && left === 0;

    return (
        <LeadCell>
            <div className="relative flex items-baseline justify-between gap-3">
                <span className="eyebrow">{t("management.overview.results.grading")}</span>
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                    {t("contests.clock.endedAt", {
                        time: formatDateTime(new Date(contestEnd(contest))),
                    })}
                </span>
            </div>
            <div className="relative flex items-center gap-3">
                <Ring
                    ratio={progress?.finals ? progress.reviewed / progress.finals : 0}
                    size={44}
                    stroke={5}
                    color={done ? "var(--ok)" : "var(--primary)"}
                />
                <span className="flex min-w-0 flex-col gap-1.5">
                    <span className={vitalNumber}>
                        {progress?.reviewed ?? "–"}
                        <span className="text-muted-foreground text-base font-normal">
                            {" / "}
                            {progress?.finals ?? "–"}
                        </span>
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                        {t("management.overview.results.reviewedFinals")}
                    </span>
                </span>
            </div>
            <Link
                to={`/management/${contest.id}/results`}
                className="focus-visible:ring-ring group relative flex w-fit max-w-full items-center gap-1 rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-2"
            >
                <span className={cn("truncate", done ? "text-ok" : "text-primary")}>
                    {done
                        ? t("management.overview.results.allReviewed")
                        : left > 0
                        ? t("management.overview.results.toReview", { count: left })
                        : t("management.overview.results.openResults")}
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
        </LeadCell>
    );
};

/**
 * After the end the overview is the contest's report: who won (for an exam: how far the grading
 * is), how many actually took part, how the submissions went over time and by verdict, how hard
 * each problem turned out to be and who cracked it first, then the final standings. The numbers
 * describe the contest window; what was submitted afterwards (upsolving) is only mentioned.
 */
export const FinishedOverview = ({ contest }: { contest: Contest }) => {
    const { members, problems, rows, maxScore } = useOverviewData(contest);
    const submissions = useContestSubmissions(problems, false);
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);

    const during = useMemo(
        () => submissions.all.filter((it) => it.at >= start && it.at <= end),
        [submissions.all, start, end]
    );
    const tallies = useMemo(
        () => tallyProblems(problems, members, during),
        [problems, members, during]
    );
    const solves = useMemo(
        () => firstSolves(problems, members, during),
        [problems, members, during]
    );

    return (
        <div className="animate-rise flex flex-col gap-4 lg:gap-5">
            <VitalStrip>
                {contest.exam ? (
                    <Grading contest={contest} members={members} />
                ) : (
                    <Winner contest={contest} rows={rows} maxScore={maxScore} />
                )}
                <ResultVitals
                    rows={rows}
                    maxScore={maxScore}
                    during={during}
                    later={submissions.all.filter((it) => it.at > end).length}
                    pending={submissions.isPending}
                    start={start}
                    end={end}
                />
            </VitalStrip>
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
                <ProblemPulse
                    contestId={contest.id}
                    tallies={tallies}
                    participants={members.length}
                    pending={submissions.isPending}
                    exam={contest.exam}
                />
                <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
                    <VerdictMix submissions={during} pending={submissions.isPending} />
                    <FirstSolves solves={solves} start={start} />
                </div>
            </div>
            <StandingsBoard
                contestId={contest.id}
                rows={rows}
                tallies={tallies}
                maxScore={maxScore}
                final
            />
            <FoldedSettings contest={contest} />
        </div>
    );
};
