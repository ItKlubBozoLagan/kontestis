import { ArrowRight, CheckCircle2, ChevronRight, Hourglass, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router";

import { Ring } from "@/components/common/Ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { problemLetter } from "@/features/arena/model";
import { GradingScaleSection } from "@/features/management/results/GradingScaleSection";
import {
    type ExamResults,
    nextUnreviewed,
    type ParticipantResult,
    type ReviewItem,
    reviewQueue,
    type ReviewState,
    useReviewOrder,
} from "@/features/management/results/model";
import { ExportButton, TaskTile, TileLegend } from "@/features/management/results/parts";
import { useExamResults } from "@/features/management/results/useExamResults";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useContestPhase } from "@/lib/clock";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "all" | ReviewState;
type Sort = "name" | "points" | "review";

const sorters: Record<Sort, (a: ParticipantResult, b: ParticipantResult) => number> = {
    name: () => 0,
    points: (a, b) => b.points - a.points,
    // whoever has the most still to review first, people without a submission last
    review: (a, b) => b.finals - b.reviewed - (a.finals - a.reviewed) || b.finals - a.finals,
};

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex flex-col gap-1 px-4 py-3 sm:px-6">
        <dt className="eyebrow">{label}</dt>
        <dd className="font-mono text-lg leading-none font-semibold tabular-nums">{value}</dd>
    </div>
);

/**
 * Where the grading stands and the one button that continues it: how many final submissions
 * are left, whose is next, and the numbers that describe the exam as a whole.
 */
const Progress = ({ results, next }: { results: ExamResults; next: ReviewItem | undefined }) => {
    const { t } = useTranslation();
    const { rows, finals, reviewed, maxScore, withoutFinals } = results;
    const left = finals - reviewed;
    const done = finals > 0 && left === 0;
    const average =
        rows.length > 0 ? rows.reduce((sum, row) => sum + row.ratio, 0) / rows.length : 0;
    const best = Math.max(0, ...rows.map((row) => row.points));

    return (
        <section className={cn("panel overflow-hidden", done && "border-ok/40")}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-5 sm:p-6">
                <Ring
                    ratio={finals > 0 ? reviewed / finals : 0}
                    size={72}
                    stroke={7}
                    color={done ? "var(--ok)" : "var(--partial)"}
                >
                    {done ? (
                        <CheckCircle2 className="text-ok size-6" />
                    ) : (
                        <span className="font-mono text-sm font-semibold tabular-nums">
                            {formatPercent(finals > 0 ? reviewed / finals : 0)}
                        </span>
                    )}
                </Ring>
                <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                    <span className="eyebrow">{t("management.results.progress.title")}</span>
                    <p className="text-2xl leading-tight font-semibold tracking-tight">
                        {finals === 0
                            ? t("management.results.progress.nothing")
                            : done
                            ? t("management.results.progress.done")
                            : t("management.results.progress.left", { count: left })}
                    </p>
                    <p className="text-muted-foreground text-sm">
                        {t("management.results.progress.detail", { reviewed, total: finals })}
                    </p>
                </div>
                {next && (
                    <div className="flex min-w-0 flex-col items-start gap-1.5 sm:items-end">
                        <Button asChild size="lg">
                            <Link to={`/review/${next.final.id}`}>
                                {t(
                                    reviewed === 0
                                        ? "management.results.progress.start"
                                        : "management.results.progress.continue"
                                )}
                                <ArrowRight />
                                <kbd className="kbd border-primary-foreground/30 text-primary-foreground hidden bg-transparent lg:inline-flex">
                                    R
                                </kbd>
                            </Link>
                        </Button>
                        <span className="text-muted-foreground max-w-full truncate text-xs">
                            {t("management.results.progress.next", {
                                name: next.member.full_name,
                                task: `${problemLetter(next.task.index)} ${
                                    next.task.problem.title
                                }`,
                            })}
                        </span>
                    </div>
                )}
            </div>
            <dl className="grid grid-cols-2 divide-x border-t sm:grid-cols-4 [&>div:nth-child(n+3)]:border-t sm:[&>div:nth-child(n+3)]:border-t-0">
                <Stat label={t("management.results.summary.participants")} value={rows.length} />
                <Stat
                    label={t("management.results.summary.withoutFinals")}
                    value={
                        <span className={cn(withoutFinals > 0 && "text-partial")}>
                            {withoutFinals}
                        </span>
                    }
                />
                <Stat
                    label={t("management.results.summary.average")}
                    value={formatPercent(average)}
                />
                <Stat
                    label={t("management.results.summary.best")}
                    value={
                        <>
                            {best}
                            <span className="text-muted-foreground text-sm font-normal">
                                {" / "}
                                {maxScore}
                            </span>
                        </>
                    }
                />
            </dl>
        </section>
    );
};

/**
 * One participant on the results roster. The whole row opens their results; the task tiles on
 * it are shortcuts into single reviews and say at a glance what is still waiting.
 */
const ResultRow = ({
    row,
    contestId,
    maxScore,
}: {
    row: ParticipantResult;
    contestId: bigint;
    maxScore: number;
}) => {
    const { member, tasks, points, ratio, grade } = row;

    return (
        // two lines on a phone (who and how much, then the tasks and actions), one from sm up
        <li className="hover:bg-muted/50 group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:flex sm:flex-wrap">
            <Link
                to={`/management/${contestId}/results/${member.user_id}`}
                className="focus-visible:after:ring-ring min-w-0 truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset sm:flex-1 sm:basis-44"
            >
                {member.full_name}
            </Link>
            <span className="relative z-10 row-start-2 flex flex-wrap gap-1">
                {tasks.map((task) => (
                    <TaskTile key={task.problem.id.toString()} task={task} />
                ))}
            </span>
            <span className="col-start-2 row-start-1 flex w-24 shrink-0 flex-col items-end gap-1.5 sm:ml-auto">
                <span className="font-mono text-sm tabular-nums">
                    <span className="font-semibold">{points}</span>
                    <span className="text-muted-foreground"> / {maxScore}</span>
                </span>
                <span className="bg-muted h-1 w-full overflow-hidden rounded-full">
                    <span
                        className="bg-primary block h-full rounded-full"
                        style={{ width: `${Math.min(100, ratio * 100)}%` }}
                    />
                </span>
            </span>
            <span className="col-start-2 row-start-2 flex items-center justify-end gap-2 sm:contents">
                <span className="text-muted-foreground hidden w-12 shrink-0 text-right font-mono text-xs tabular-nums sm:block">
                    {formatPercent(ratio)}
                </span>
                <span className="w-6 shrink-0 text-center font-mono text-base font-semibold sm:w-9">
                    {grade ?? <span className="text-muted-foreground/50">–</span>}
                </span>
                <ExportButton
                    contestId={contestId}
                    userId={member.user_id}
                    name={member.full_name}
                    compact
                    className="relative z-10"
                />
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </span>
        </li>
    );
};

/**
 * Exam results as a grading workspace: progress and "continue reviewing" on top, then every
 * participant with their tasks (what is reviewed, what waits), points and grade — and the
 * grading scale next to the results it produces.
 */
const ExamResultsPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const contest = useManagedContest();
    const phase = useContestPhase(contest);
    const results = useExamResults(contest.id);
    const order = useReviewOrder((state) => state.order);
    const [filter, setFilter] = useState<Filter>("all");
    const [sort, setSort] = useState<Sort>("name");
    const [search, setSearch] = useState("");
    const needle = useDeferredValue(search).trim().toLowerCase();

    const next = useMemo(
        () => nextUnreviewed(reviewQueue(results.rows, order)),
        [results.rows, order]
    );

    useHotkeys({ r: () => next && void navigate(`/review/${next.final.id}`) });

    const gradeCounts = useMemo(() => {
        const counts = new Map<string, number>();

        for (const row of results.rows)
            if (row.grade !== undefined) counts.set(row.grade, (counts.get(row.grade) ?? 0) + 1);

        return counts;
    }, [results.rows]);

    const counts: Record<Filter, number> = {
        all: results.rows.length,
        pending: results.rows.filter((row) => row.state === "pending").length,
        reviewed: results.rows.filter((row) => row.state === "reviewed").length,
        none: results.withoutFinals,
    };

    const shown = results.rows
        .filter(
            (row) =>
                (filter === "all" || row.state === filter) &&
                (!needle || row.member.full_name.toLowerCase().includes(needle))
        )
        .sort(sorters[sort]);

    return (
        <div className="flex flex-col gap-6">
            {phase !== "finished" && (
                <p className="border-partial/40 bg-partial/12 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm">
                    <Hourglass className="text-partial mt-0.5 size-4 shrink-0" />
                    {t(
                        phase === "running"
                            ? "management.results.notAvailable"
                            : "management.results.notStarted"
                    )}
                </p>
            )}

            <Progress results={results} next={next} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
                <section className="flex min-w-0 flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-56">
                            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                            <Input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder={t("management.results.search")}
                                aria-label={t("management.results.search")}
                                className="bg-card h-8 pl-8"
                            />
                        </div>
                        <ToggleGroup
                            type="single"
                            variant="outline"
                            size="sm"
                            value={filter}
                            onValueChange={(value) => value && setFilter(value as Filter)}
                            className="max-w-full overflow-x-auto"
                        >
                            {(["all", "pending", "reviewed", "none"] as const).map((value) => (
                                <ToggleGroupItem
                                    key={value}
                                    value={value}
                                    className="shrink-0 gap-1.5 px-3"
                                >
                                    {t(`management.results.filter.${value}`)}
                                    <span className="font-mono text-xs opacity-70">
                                        {counts[value]}
                                    </span>
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                        <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
                            <SelectTrigger
                                size="sm"
                                className="bg-card ml-auto"
                                aria-label={t("management.results.sort.label")}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {(["name", "points", "review"] as const).map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {t(`management.results.sort.${value}`)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    {shown.length === 0 ? (
                        <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center text-sm">
                            {results.rows.length === 0
                                ? t("management.results.empty")
                                : t("common.noResults")}
                        </p>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
                                <h2 className="eyebrow flex items-center gap-1.5">
                                    {t("management.results.summary.participants")}
                                    <span className="font-mono opacity-70">{shown.length}</span>
                                </h2>
                                <TileLegend />
                            </div>
                            <ol className="panel divide-y overflow-hidden">
                                {shown.map((row) => (
                                    <ResultRow
                                        key={row.member.id.toString()}
                                        row={row}
                                        contestId={contest.id}
                                        maxScore={results.maxScore}
                                    />
                                ))}
                            </ol>
                        </>
                    )}
                </section>
                <GradingScaleSection
                    contestId={contest.id}
                    scales={results.scales}
                    counts={gradeCounts}
                />
            </div>
        </div>
    );
};

/** Results and grading exist only for exams; a contest reached here by URL goes to its overview. */
export const ResultsPage = () => {
    const contest = useManagedContest();

    if (!contest.exam) return <Navigate to={`/management/${contest.id}`} replace />;

    return <ExamResultsPage />;
};
