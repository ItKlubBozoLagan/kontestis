import type { SubmissionByProblemResponse } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { CheckCircle2, ChevronRight, Maximize2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import type { VisibleProblem } from "@/api/problems";
import { submissionQueries, useSetFinalSubmission } from "@/api/submissions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ClusterMatrix } from "@/features/arena/ClusterMatrix";
import { useArena } from "@/features/arena/context";
import { useRunsStore } from "@/features/arena/runs";
import { runTone, toneSoft, toneText, verdictStyle } from "@/features/arena/verdict";
import { SubmissionsTable } from "@/features/submissions/SubmissionsTable";
import { useDateLocale } from "@/hooks/useDateLocale";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

const COLLAPSED = 5;

/** Opens the run inspector (a side sheet driven by `?run=`), keeping the statement in place. */
/** History state of an inspector entry that was opened from inside the app. */
export const OPENED_HERE = { inspector: true };

let focusBeforeInspector: Element | null = null;

/** Hands the keyboard focus back to whatever opened the run inspector, if it is still there. */
export const restoreFocusAfterInspector = () => {
    if (focusBeforeInspector instanceof HTMLElement && focusBeforeInspector.isConnected)
        focusBeforeInspector.focus();

    focusBeforeInspector = null;
};

export const useOpenRun = () => {
    const [, setParams] = useSearchParams();

    return (submissionId: bigint) => {
        focusBeforeInspector = document.activeElement;

        setParams(
            (previous) => {
                const next = new URLSearchParams(previous);

                next.set("run", submissionId.toString());

                return next;
            },
            // marks the history entry as ours, so closing can simply step back out of it
            { state: OPENED_HERE }
        );
    };
};

/** Exam only: marks a submission as the one to be graded, or shows that it already is. */
export const FinalControl = ({
    submissionId,
    isFinal,
}: {
    submissionId: bigint;
    isFinal: boolean;
}) => {
    const { t } = useTranslation();
    const setFinal = useSetFinalSubmission();

    if (isFinal)
        return (
            <span className="border-primary/40 bg-primary/12 text-primary flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium">
                <CheckCircle2 className="size-3.5" />
                {t("submissions.body.final")}
            </span>
        );

    return (
        <Button
            size="sm"
            variant="outline"
            className="h-7"
            disabled={setFinal.isPending}
            onClick={() =>
                setFinal.mutate(submissionId, {
                    onSuccess: () => toast.success(t("submissions.body.finalSet")),
                })
            }
        >
            {t("submissions.body.setFinal")}
        </Button>
    );
};

const RunPeek = ({
    run,
    reveal,
    problem,
}: {
    run: Extract<SubmissionByProblemResponse, { completed: true }>;
    reveal: boolean;
    problem: VisibleProblem;
}) => {
    const { t } = useTranslation();
    const { contest, phase, finals } = useArena();
    const openRun = useOpenRun();
    const { data: clusters, isPending } = useQuery(submissionQueries.details(run.id));
    const final = finals.get(problem.id.toString());

    return (
        <div className="flex flex-col gap-3 border-t px-3 py-3">
            {isPending ? (
                <Skeleton className="h-10 w-full" />
            ) : clusters && clusters.length > 0 ? (
                <ClusterMatrix clusters={clusters} reveal={reveal} />
            ) : (
                <p className="text-muted-foreground text-xs">
                    {run.verdict === "compilation_error"
                        ? t("arena.runs.compileHint")
                        : t("submissions.view.noResults")}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                    {run.time_used_millis} ms · {run.memory_used_megabytes} MiB
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                    {contest.exam && (final?.submission_id === run.id || phase === "running") && (
                        <FinalControl
                            submissionId={run.id}
                            isFinal={final?.submission_id === run.id}
                        />
                    )}
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-7"
                        onClick={() => openRun(run.id)}
                    >
                        <Maximize2 />
                        {t("arena.runs.details")}
                    </Button>
                </span>
            </div>
        </div>
    );
};

/**
 * The viewer's submissions for one problem, newest first, as a live feed. A submission shows up
 * the instant it is sent, shimmers while it is judged and then opens itself to reveal the result
 * cluster by cluster — the contestant never has to navigate away to learn what happened.
 */
export const RunList = ({ problem }: { problem: VisibleProblem }) => {
    const { t } = useTranslation();
    const locale = useDateLocale();
    const { contest, phase, finals, access } = useArena();
    const { data, isPending } = useQuery(submissionQueries.byProblem(problem.id));
    const [expanded, setExpanded] = useState<string | null | undefined>(undefined);
    const [showAll, setShowAll] = useState(false);
    const [everyone, setEveryone] = useState(false);
    const track = useRunsStore((state) => state.track);
    const revealed = useRunsStore((state) => state.revealed);
    const problemKey = problem.id.toString();

    const runs = useMemo(() => [...(data ?? [])].sort((a, b) => (b.id > a.id ? 1 : -1)), [data]);

    // hand anything still being judged to the arena-wide watcher, which follows it to its
    // verdict even after the contestant has moved on to another problem
    useEffect(() => {
        for (const run of runs) if (!run.completed) track(problemKey, run.id.toString());
    }, [runs, problemKey, track]);

    // a verdict just arrived for one of these: open it
    const landed = runs.find((run) => run.completed && run.id.toString() === revealed);

    useEffect(() => {
        if (landed) setExpanded(landed.id.toString());
    }, [landed]);

    const latestCompleted = runs.find((run) => run.completed);
    const open = expanded === undefined ? latestCompleted?.id.toString() : expanded;
    const visible = showAll ? runs : runs.slice(0, COLLAPSED);
    const canSeeEveryone = access.canViewPrivate || phase === "finished";
    const final = finals.get(problem.id.toString());

    return (
        <section className="flex flex-col gap-2" aria-label={t("arena.runs.title")}>
            <p role="status" className="sr-only">
                {landed?.completed &&
                    t("arena.runs.announce", {
                        verdict: t(`verdicts.${landed.verdict}`, { defaultValue: landed.verdict }),
                        score: landed.awarded_score,
                        max: problem.score,
                    })}
            </p>
            <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="eyebrow">
                    {t("arena.runs.title")}
                    {runs.length > 0 && <span className="ml-1.5 opacity-70">{runs.length}</span>}
                </h2>
                {canSeeEveryone && (
                    <button
                        type="button"
                        onClick={() => setEveryone(true)}
                        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
                    >
                        <Users className="size-3.5" />
                        {t("problems.individual.submissions.all")}
                    </button>
                )}
            </div>
            {isPending ? (
                <Skeleton className="h-12 w-full rounded-lg" />
            ) : runs.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-5 text-center text-sm">
                    {t("arena.runs.empty")}
                </p>
            ) : (
                <ol className="flex flex-col gap-1.5">
                    {visible.map((run) => {
                        const key = run.id.toString();

                        if (!run.completed)
                            return (
                                <li
                                    key={key}
                                    className="bg-card animate-rise relative overflow-hidden rounded-lg border"
                                >
                                    <div className="flex items-center gap-2.5 px-3 py-2">
                                        <span
                                            className={cn(
                                                "flex size-6 items-center justify-center rounded-md border",
                                                toneSoft.pending
                                            )}
                                        >
                                            <span className="bg-pending animate-breathe size-1.5 rounded-full" />
                                        </span>
                                        <span className="flex-1 text-sm font-medium">
                                            {t("verdicts.pending")}
                                        </span>
                                        <span className="text-muted-foreground text-xs">
                                            {t(`programmingLanguages.${run.language}`)}
                                        </span>
                                    </div>
                                    <div className="scanline h-0.5 w-full" />
                                </li>
                            );

                        const tone = runTone(run.verdict, run.awarded_score, problem.score);
                        const Icon = verdictStyle(run.verdict).icon;
                        const isOpen = open === key;
                        const isFinal = final?.submission_id === run.id;

                        return (
                            <li
                                key={key}
                                className={cn(
                                    "bg-card overflow-hidden rounded-lg border transition-shadow",
                                    revealed === key && "animate-rise",
                                    revealed === key && tone === "ok" && "ring-ok/60 ring-2"
                                )}
                            >
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => setExpanded(isOpen ? null : key)}
                                    className="hover:bg-muted/50 focus-visible:ring-ring flex w-full items-center gap-2.5 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
                                >
                                    <span
                                        className={cn(
                                            "flex size-6 shrink-0 items-center justify-center rounded-md border",
                                            toneSoft[tone]
                                        )}
                                    >
                                        <Icon className="size-3.5" />
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col">
                                        <span className="flex items-center gap-1.5 truncate text-sm font-medium">
                                            {t(`verdicts.${run.verdict}`, {
                                                defaultValue: run.verdict,
                                            })}
                                            {isFinal && (
                                                <CheckCircle2
                                                    className="text-primary size-3.5"
                                                    aria-label={t("submissions.body.final")}
                                                />
                                            )}
                                        </span>
                                        <span className="text-muted-foreground truncate text-xs">
                                            {t(`programmingLanguages.${run.language}`)}
                                            {" · "}
                                            {formatDistanceToNowStrict(snowflakeTime(run.id), {
                                                addSuffix: true,
                                                locale,
                                            })}
                                        </span>
                                    </span>
                                    <span
                                        className={cn(
                                            "font-mono text-sm font-semibold tabular-nums",
                                            toneText[tone]
                                        )}
                                    >
                                        {run.awarded_score}
                                        <span className="text-muted-foreground font-normal">
                                            /{problem.score}
                                        </span>
                                    </span>
                                    <ChevronRight
                                        className={cn(
                                            "text-muted-foreground size-4 shrink-0 transition-transform",
                                            isOpen && "rotate-90"
                                        )}
                                    />
                                </button>
                                {isOpen && (
                                    <RunPeek
                                        run={run}
                                        reveal={revealed === key}
                                        problem={problem}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}
            {runs.length > COLLAPSED && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setShowAll((value) => !value)}
                >
                    {showAll
                        ? t("common.showLess")
                        : t("arena.runs.showAll", { count: runs.length })}
                </Button>
            )}
            <Sheet open={everyone} onOpenChange={setEveryone}>
                <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-3xl">
                    <SheetHeader>
                        <SheetTitle>
                            {t("problems.individual.submissions.all")} · {problem.title}
                        </SheetTitle>
                    </SheetHeader>
                    <div className="px-4 pb-6">
                        {everyone && (
                            <SubmissionsTable
                                mode="all"
                                problem={problem}
                                contest={contest}
                                canRejudge={access.canEdit}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </section>
    );
};
