import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { problemLetter, type ProblemStatus, statusFill } from "@/features/arena/model";
import type { ProblemTally } from "@/features/management/overview/stats";
import { cn } from "@/lib/utils";

const tileTone: Record<ProblemStatus, string> = {
    unattempted: "bg-secondary text-muted-foreground",
    zero: "bg-bad/12 text-bad",
    partial: "bg-partial/12 text-partial",
    full: "bg-ok/15 text-ok",
};

const segments = ["full", "partial", "zero"] as const;

/** The best any participant has done on the problem so far: what its letter tile is tinted by. */
const bestOutcome = (tally: ProblemTally): ProblemStatus =>
    segments.find((status) => tally[status] > 0) ?? "unattempted";

const Legend = () => {
    const { t } = useTranslation();

    return (
        <span className="text-muted-foreground flex items-center gap-2.5 text-[11px]">
            {segments.map((status) => (
                <span key={status} className="flex items-center gap-1">
                    <span className={cn("size-2 rounded-[3px]", statusFill[status])} />
                    {t(`management.overview.pulse.${status}`)}
                </span>
            ))}
        </span>
    );
};

const PulseRow = ({
    contestId,
    tally,
    participants,
    pending,
}: {
    contestId: bigint;
    tally: ProblemTally;
    participants: number;
    pending: boolean;
}) => {
    const { t } = useTranslation();
    const tried = participants - tally.unattempted;

    return (
        <Link
            to={`/management/${contestId}/problems/${tally.problem.id}`}
            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-4 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
            <span
                className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold",
                    tileTone[bestOutcome(tally)]
                )}
            >
                {problemLetter(tally.index)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">{tally.problem.title}</span>
                    <span
                        className="shrink-0 text-xs"
                        title={
                            pending
                                ? undefined
                                : t("management.overview.pulse.detail", {
                                      solved: tally.full,
                                      tried,
                                      participants,
                                      submissions: tally.submissions,
                                  })
                        }
                    >
                        <span
                            className={cn(
                                "font-mono font-semibold tabular-nums",
                                tally.full > 0 && "text-ok"
                            )}
                        >
                            {tally.full}
                        </span>
                        <span className="text-muted-foreground font-mono tabular-nums">
                            {" / "}
                            {tried}
                        </span>
                        {!pending && (
                            <span className="text-muted-foreground hidden sm:inline">
                                {" · "}
                                {t("management.overview.pulse.runs", { count: tally.submissions })}
                            </span>
                        )}
                    </span>
                </span>
                <span className="bg-muted flex h-1.5 gap-px overflow-hidden rounded-full">
                    {segments.map(
                        (status) =>
                            tally[status] > 0 && (
                                <span
                                    key={status}
                                    className={cn(
                                        "h-full transition-[width] duration-700",
                                        statusFill[status],
                                        status === "zero" && "opacity-60"
                                    )}
                                    style={{
                                        width: `${
                                            (tally[status] / Math.max(participants, 1)) * 100
                                        }%`,
                                    }}
                                />
                            )
                    )}
                </span>
            </span>
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};

/**
 * Every problem as one bar of the whole field: who has it (green), who is part of the way
 * (amber), who is stuck on zero (red) and who hasn't touched it. During a contest this is where
 * a broken problem shows first — lots of red, nothing green — and afterwards it reads as how
 * hard each problem turned out to be. The numbers are full scores out of those who tried, then
 * the traffic. Rows open the problem in the studio.
 */
export const ProblemPulse = ({
    contestId,
    tallies,
    participants,
    pending = false,
    exam = false,
    className,
}: {
    contestId: bigint;
    tallies: ProblemTally[];
    participants: number;
    /** Submissions are still loading: the traffic of a problem isn't known yet. */
    pending?: boolean;
    exam?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();

    return (
        <section className={cn("panel flex flex-col overflow-hidden", className)}>
            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2">
                <h2 className="eyebrow">
                    {t(exam ? "contests.view.examProblems" : "contests.view.problems")}
                    <span className="ml-1.5 opacity-70">{tallies.length}</span>
                </h2>
                {tallies.length > 0 && <Legend />}
            </header>
            {tallies.length === 0 ? (
                <p className="text-muted-foreground px-4 pt-2 pb-6 text-center text-sm">
                    {t("contests.view.noProblems")}
                </p>
            ) : (
                <ol className="divide-y border-t">
                    {tallies.map((tally) => (
                        <li key={tally.problem.id.toString()}>
                            <PulseRow
                                contestId={contestId}
                                tally={tally}
                                participants={participants}
                                pending={pending}
                            />
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};
