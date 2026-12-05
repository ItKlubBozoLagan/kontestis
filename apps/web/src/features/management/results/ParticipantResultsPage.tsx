import type { ContestMemberWithInfo } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useParams } from "react-router";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { submissionQueries } from "@/api/submissions";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { sortProblems } from "@/features/arena/model";
import { type Tally, tally, type TaskResult } from "@/features/management/results/model";
import { ExportButton, TaskTile, TileLegend } from "@/features/management/results/parts";
import { ReviewStatus } from "@/features/management/results/ReviewStatus";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useHotkeys } from "@/hooks/useHotkeys";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const Stat = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6">
        <dt className="eyebrow">{label}</dt>
        <dd className="font-mono text-lg leading-none font-semibold tabular-nums">{children}</dd>
    </div>
);

/** Step to the participant before or after this one on the results roster. */
const Sibling = ({
    member,
    base,
    label,
    hotkey,
    children,
}: {
    member: ContestMemberWithInfo | undefined;
    base: string;
    label: string;
    hotkey: string;
    children: ReactNode;
}) => {
    if (!member)
        return (
            <Button variant="outline" size="icon" className="size-8" disabled aria-label={label}>
                {children}
            </Button>
        );

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button variant="outline" size="icon" className="size-8" asChild>
                    <Link to={`${base}/${member.user_id}`} aria-label={label}>
                        {children}
                    </Link>
                </Button>
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
                <span className="max-w-56 truncate">{member.full_name}</span>
                <kbd className="kbd">{hotkey}</kbd>
            </TooltipContent>
        </Tooltip>
    );
};

/**
 * One task on a participant's exam. A handed-in task is a link into its review; the points are
 * what currently counts, which is the automatic score until a grader changes it.
 */
const TaskRow = ({ task }: { task: TaskResult }) => {
    const { t } = useTranslation();
    const { problem, final } = task;
    const body = (
        <>
            <TaskTile task={task} link={false} className="size-9 rounded-lg text-sm" />
            <span className="flex min-w-0 flex-1 basis-40 flex-col gap-1">
                <span
                    className={cn(
                        "truncate text-[15px] font-medium",
                        !final && "text-muted-foreground"
                    )}
                >
                    {problem.title}
                </span>
                <ReviewStatus state={!final ? "none" : final.reviewed ? "reviewed" : "pending"} />
            </span>
            <span className="flex w-24 shrink-0 flex-col items-end gap-1.5">
                <span className="font-mono text-sm tabular-nums">
                    <span className={cn("font-semibold", !final && "text-muted-foreground")}>
                        {final ? final.final_score : "–"}
                    </span>
                    <span className="text-muted-foreground"> / {problem.score}</span>
                </span>
                <span className="bg-muted h-1 w-full overflow-hidden rounded-full">
                    <span
                        className="bg-primary block h-full rounded-full"
                        style={{
                            width: `${
                                final && problem.score > 0
                                    ? Math.min(100, (final.final_score / problem.score) * 100)
                                    : 0
                            }%`,
                        }}
                    />
                </span>
            </span>
        </>
    );

    if (!final)
        return (
            <li className="flex items-center gap-3.5 px-4 py-3">
                {body}
                <span className="size-4 shrink-0" aria-hidden />
            </li>
        );

    return (
        <li>
            <Link
                to={`/review/${final.id}`}
                aria-label={t("management.results.participant.openTask", { task: problem.title })}
                className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3.5 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
                {body}
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
        </li>
    );
};

const Summary = ({ result }: { result: Tally }) => {
    const { t } = useTranslation();

    return (
        <dl className="grid grid-cols-2 divide-x border-t sm:grid-cols-4 [&>div:nth-child(n+3)]:border-t sm:[&>div:nth-child(n+3)]:border-t-0">
            <Stat label={t("management.results.participant.points")}>
                {result.points}
                <span className="text-muted-foreground text-sm font-normal">
                    {" / "}
                    {result.maxScore}
                </span>
            </Stat>
            <Stat label={t("management.results.participant.share")}>
                {formatPercent(result.ratio)}
            </Stat>
            <Stat label={t("management.results.participant.grade")}>
                {result.grade ?? <span className="text-muted-foreground/50">–</span>}
            </Stat>
            <Stat label={t("management.results.participant.reviewed")}>
                <span
                    className={cn(
                        result.state === "pending" && "text-partial",
                        result.state === "reviewed" && "text-ok"
                    )}
                >
                    {result.reviewed}
                </span>
                <span className="text-muted-foreground text-sm font-normal">
                    {" / "}
                    {result.finals}
                </span>
            </Stat>
        </dl>
    );
};

/**
 * One participant's exam: what they handed in for each task, what it is worth right now and
 * what still waits for a grader — with the way into the next review and to the participants
 * on either side, so results can be read (or graded) student by student.
 */
const ExamParticipantPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { userId = "0" } = useParams<{ userId: string }>();
    const contest = useManagedContest();
    const { data: problems } = useSuspenseQuery(problemQueries.byContest(contest.id));
    const { data: finals } = useSuspenseQuery(submissionQueries.finalForUser(contest.id, userId));
    const { data: scales } = useSuspenseQuery(contestQueries.gradingScales(contest.id));
    const { data: everyone } = useQuery(contestQueries.leaderboard(contest.id, true));
    const { data: ranked } = useQuery(contestQueries.leaderboard(contest.id));
    const base = `/management/${contest.id}/results`;

    const member = everyone?.find((it) => it.user_id.toString() === userId);
    const result = useMemo(
        () => tally(sortProblems(problems), finals, scales),
        [problems, finals, scales]
    );

    // the same order as the results roster, so stepping matches what the list showed
    const roster = useMemo(
        () => [...(ranked ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)),
        [ranked]
    );
    const place = roster.findIndex((it) => it.user_id.toString() === userId);
    const previous = place > 0 ? roster[place - 1] : undefined;
    const next = place === -1 ? undefined : roster[place + 1];
    const pending = result.tasks.find((task) => task.final && !task.final.reviewed)?.final;

    const open = (sibling: ContestMemberWithInfo | undefined) =>
        sibling && void navigate(`${base}/${sibling.user_id}`);

    useHotkeys({
        j: () => open(next),
        k: () => open(previous),
        r: () => pending && void navigate(`/review/${pending.id}`),
    });

    return (
        <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
                <Button variant="ghost" size="sm" asChild className="-ml-2">
                    <Link to={base}>
                        <ArrowLeft />
                        {t("management.results.participant.back")}
                    </Link>
                </Button>
                <div className="flex items-center gap-2">
                    {place !== -1 && (
                        <span className="text-muted-foreground font-mono text-xs tabular-nums">
                            {place + 1} / {roster.length}
                        </span>
                    )}
                    <Sibling
                        member={previous}
                        base={base}
                        label={t("management.results.participant.previous")}
                        hotkey="K"
                    >
                        <ChevronLeft />
                    </Sibling>
                    <Sibling
                        member={next}
                        base={base}
                        label={t("management.results.participant.next")}
                        hotkey="J"
                    >
                        <ChevronRight />
                    </Sibling>
                </div>
            </div>

            <section className="panel overflow-hidden">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-5 sm:p-6">
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="eyebrow">{t("management.results.participant.title")}</span>
                        <h2 className="text-2xl leading-tight font-semibold tracking-tight break-words sm:text-3xl">
                            {member?.full_name ?? t("management.questions.unknownMember")}
                        </h2>
                        <p className="text-muted-foreground text-sm">
                            {t("management.results.participant.summary", {
                                finals: result.finals,
                                tasks: result.tasks.length,
                            })}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <ExportButton
                            contestId={contest.id}
                            userId={userId}
                            name={member?.full_name ?? t("management.questions.unknownMember")}
                        />
                        {pending && (
                            <Button asChild size="sm">
                                <Link to={`/review/${pending.id}`}>
                                    {t("management.results.participant.review")}
                                    <ArrowRight />
                                    <kbd className="kbd border-primary-foreground/30 text-primary-foreground hidden bg-transparent lg:inline-flex">
                                        R
                                    </kbd>
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
                <Summary result={result} />
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="eyebrow px-1">{t("management.results.participant.tasks")}</h2>
                {result.tasks.length === 0 ? (
                    <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center text-sm">
                        {t("management.results.participant.empty")}
                    </p>
                ) : (
                    <>
                        <ol className="panel divide-y overflow-hidden">
                            {result.tasks.map((task) => (
                                <TaskRow key={task.problem.id.toString()} task={task} />
                            ))}
                        </ol>
                        <TileLegend className="px-1" />
                    </>
                )}
            </section>
        </div>
    );
};

/** Only exams have per-participant results; any other contest goes to its overview. */
export const ParticipantResultsPage = () => {
    const contest = useManagedContest();

    if (!contest.exam) return <Navigate to={`/management/${contest.id}`} replace />;

    return <ExamParticipantPage />;
};
