import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { problemLetter } from "@/features/arena/model";
import { toneFill } from "@/features/arena/verdict";
import { type FirstSolve, verdictBreakdown } from "@/features/management/overview/stats";
import type { FeedSubmission } from "@/features/management/overview/useContestSubmissions";
import { formatClock } from "@/lib/clock";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Every submission of the contest by verdict: one stacked bar and what each colour stands for.
 * A contest that is mostly red or violet says something about its statements or its limits.
 */
export const VerdictMix = ({
    submissions,
    pending,
}: {
    submissions: FeedSubmission[];
    pending: boolean;
}) => {
    const { t } = useTranslation();
    const breakdown = useMemo(() => verdictBreakdown(submissions), [submissions]);

    return (
        <section className="panel flex flex-col gap-3 p-4">
            <h2 className="eyebrow">
                {t("management.overview.results.verdicts")}
                {submissions.length > 0 && (
                    <span className="ml-1.5 opacity-70">{submissions.length}</span>
                )}
            </h2>
            {submissions.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {pending ? t("common.loading") : t("management.overview.control.feed.empty")}
                </p>
            ) : (
                <>
                    <div className="bg-muted flex h-2.5 gap-px overflow-hidden rounded-full">
                        {breakdown.map(({ verdict, count, tone, faded }) => (
                            <span
                                key={verdict}
                                className={cn("h-full", toneFill[tone], faded && "opacity-55")}
                                style={{ width: `${(count / submissions.length) * 100}%` }}
                            />
                        ))}
                    </div>
                    <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                        {breakdown.map(({ verdict, count, tone, faded }) => (
                            <li key={verdict} className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        "size-2 shrink-0 rounded-[3px]",
                                        toneFill[tone],
                                        faded && "opacity-55"
                                    )}
                                />
                                <span className="min-w-0 flex-1 truncate">
                                    {verdict === "other"
                                        ? t("management.overview.results.otherVerdicts")
                                        : t(`verdicts.${verdict}`, { defaultValue: verdict })}
                                </span>
                                <span className="font-mono text-xs font-semibold tabular-nums">
                                    {count}
                                </span>
                                <span className="text-muted-foreground w-9 text-right font-mono text-xs tabular-nums">
                                    {formatPercent(count / submissions.length)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
};

const firstRow = "flex items-center gap-3 px-4 py-2 text-sm";

/**
 * Who cracked each problem first and how far into the contest: the part of the story the
 * standings don't tell. A solved row opens the submission that did it.
 */
export const FirstSolves = ({ solves, start }: { solves: FirstSolve[]; start: number }) => {
    const { t } = useTranslation();

    if (!solves.some((it) => it.solve)) return null;

    return (
        <section className="panel flex flex-col overflow-hidden">
            <h2 className="eyebrow px-4 pt-3.5 pb-2">{t("management.overview.results.first")}</h2>
            <ol className="divide-y border-t">
                {solves.map(({ problem, index, solve }) => {
                    const tile = (
                        <span
                            className={cn(
                                "flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold",
                                solve ? "bg-ok/15 text-ok" : "bg-secondary text-muted-foreground"
                            )}
                        >
                            {problemLetter(index)}
                        </span>
                    );

                    return (
                        <li key={problem.id.toString()}>
                            {solve ? (
                                <Link
                                    to={`/submission/${solve.id}`}
                                    className={cn(
                                        firstRow,
                                        "hover:bg-muted/50 focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset"
                                    )}
                                >
                                    {tile}
                                    <span className="min-w-0 flex-1 truncate font-medium">
                                        {solve.full_name}
                                    </span>
                                    <span className="text-muted-foreground hidden max-w-40 truncate text-xs sm:inline">
                                        {problem.title}
                                    </span>
                                    <span
                                        className="w-16 shrink-0 text-right font-mono text-xs tabular-nums"
                                        title={t("management.overview.results.firstAt")}
                                    >
                                        {formatClock(solve.at - start)}
                                    </span>
                                </Link>
                            ) : (
                                <div className={cn(firstRow, "text-muted-foreground")}>
                                    {tile}
                                    <span className="min-w-0 flex-1 truncate">
                                        {t("management.overview.results.unsolved")}
                                    </span>
                                    <span className="hidden max-w-40 truncate text-xs sm:inline">
                                        {problem.title}
                                    </span>
                                    <span className="w-16 shrink-0 text-right font-mono text-xs">
                                        –
                                    </span>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
};
