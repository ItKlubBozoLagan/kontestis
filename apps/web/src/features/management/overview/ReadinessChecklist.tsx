import type { Cluster, Contest } from "@kontestis/models";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronRight, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { type ComponentType, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toneSoft, toneText } from "@/features/arena/verdict";
import {
    type CheckStatus,
    type ReadinessCheck,
    readinessChecks,
    type ReadinessSummary,
    summarise,
} from "@/features/management/overview/readiness";
import { useCoarseNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

const PENDING_POLL = 10_000;

const looks: Record<
    CheckStatus,
    { icon: ComponentType<{ className?: string }>; tone: keyof typeof toneSoft }
> = {
    pass: { icon: Check, tone: "ok" },
    warn: { icon: TriangleAlert, tone: "partial" },
    fail: { icon: X, tone: "bad" },
    loading: { icon: LoaderCircle, tone: "muted" },
};

/** Signal colour of a readiness state, for rings and numbers outside this file. */
export const readinessColor: Record<CheckStatus, string> = {
    pass: "var(--ok)",
    warn: "var(--partial)",
    fail: "var(--bad)",
    loading: "var(--muted-foreground)",
};

/**
 * Loads what the checklist needs — the problem list, the clusters of every problem and the
 * testcase count of every scored cluster (one request per cluster, never per testcase) — and
 * runs the checks. The schedule check only needs minute precision, so nothing ticks here.
 */
export const useReadiness = (contest: Contest) => {
    const { t } = useTranslation();
    const now = useCoarseNow();
    const { data: problems } = useSuspenseQuery(problemQueries.byContest(contest.id));
    const { data: members } = useSuspenseQuery(contestQueries.leaderboard(contest.id));

    const clusterResults = useQueries({
        queries: problems.map((problem) => ({
            ...problemQueries.clusters(problem.id),
            // slow poll: a cluster can stay "pending" for a long time
            refetchInterval: (query: { state: { data?: Cluster[] } }) =>
                query.state.data?.some((cluster) => cluster.status === "pending")
                    ? PENDING_POLL
                    : false,
        })),
    });

    const scoredClusters = clusterResults.flatMap((result) =>
        (result.data ?? []).filter((cluster) => !cluster.is_sample)
    );

    const testcaseResults = useQueries({
        queries: scoredClusters.map((cluster) => ({
            ...problemQueries.testcases(cluster.problem_id, cluster.id),
            select: (testcases: unknown[]) => testcases.length,
        })),
    });

    const clusters = new Map(
        problems.map((problem, index) => [problem.id.toString(), clusterResults[index]?.data])
    );
    const testcaseCounts = new Map(
        scoredClusters.map((cluster, index) => [
            cluster.id.toString(),
            testcaseResults[index]?.data,
        ])
    );

    const checks = readinessChecks({
        contest,
        problems,
        clusters,
        testcaseCounts,
        participants: members.length,
        now,
        t,
    });

    return { checks, summary: summarise(checks) };
};

export type Readiness = ReturnType<typeof useReadiness>;

/** "Ready to go", "2 things to fix", "1 warning": the checklist in three words. */
export const useReadinessLabel = ({ status, fails, warnings }: ReadinessSummary) => {
    const { t } = useTranslation();

    switch (status) {
        case "fail":
            return t("management.overview.readiness.fail", { count: fails });
        case "warn":
            return t("management.overview.readiness.warning", { count: warnings });
        case "pass":
            return t("management.overview.readiness.ready");
        default:
            return t("management.overview.readiness.checking");
    }
};

const rowClass = "flex items-center gap-3 px-4 py-3";

const CheckRow = ({ check }: { check: ReadinessCheck }) => {
    const { t } = useTranslation();
    const { icon: Icon, tone } = looks[check.status];
    const failing = check.status === "fail" || check.status === "warn";

    const body = (
        <>
            <span
                className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-md border",
                    toneSoft[tone]
                )}
            >
                <Icon className={cn("size-3.5", check.status === "loading" && "animate-spin")} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">{check.title}</span>
                <span
                    className={cn(
                        "text-sm break-words",
                        failing ? "text-foreground/80" : "text-muted-foreground"
                    )}
                >
                    {check.detail}
                </span>
            </span>
        </>
    );

    if (!check.href) return <li className={rowClass}>{body}</li>;

    return (
        <li>
            <Link
                to={check.href}
                className={cn(
                    rowClass,
                    "hover:bg-muted/50 focus-visible:ring-ring group outline-none focus-visible:ring-2 focus-visible:ring-inset"
                )}
            >
                {body}
                <span
                    className={cn(
                        "shrink-0 text-xs font-medium",
                        failing ? toneText[tone] : "text-muted-foreground"
                    )}
                >
                    {t(
                        failing
                            ? "management.overview.readiness.fix"
                            : "management.overview.readiness.view"
                    )}
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
        </li>
    );
};

/**
 * Before the start: every check that decides whether the contest can run, in the order a
 * contest is built (problems, tests, points, schedule, people). A failing row says what is
 * wrong and is a link straight to where it is fixed.
 */
export const LaunchChecklist = ({
    readiness: { checks, summary },
    className,
}: {
    readiness: Readiness;
    className?: string;
}) => {
    const { t } = useTranslation();
    const label = useReadinessLabel(summary);

    return (
        <section className={cn("panel flex flex-col overflow-hidden", className)}>
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2.5">
                <h2 className="eyebrow">{t("management.overview.readiness.title")}</h2>
                <span className={cn("text-xs font-medium", toneText[looks[summary.status].tone])}>
                    {label}
                </span>
            </header>
            <ul className="divide-y border-t">
                {checks.map((check) => (
                    <CheckRow key={check.id} check={check} />
                ))}
            </ul>
        </section>
    );
};

/**
 * While the contest runs the checklist stays out of the way — unless something is actually
 * broken (a problem without tests, a failed generator). Then it is the loudest thing in the
 * control room, with the failing checks one click away.
 */
export const ReadinessAlert = ({ contest }: { contest: Contest }) => {
    const { t } = useTranslation();
    const { checks, summary } = useReadiness(contest);
    const label = useReadinessLabel(summary);
    const [open, setOpen] = useState(false);
    const unresolved = checks.filter((it) => it.status === "fail" || it.status === "warn");

    if (summary.fails === 0) return null;

    return (
        <Collapsible
            open={open}
            onOpenChange={setOpen}
            className="panel border-bad/40 overflow-hidden"
        >
            <CollapsibleTrigger asChild>
                <button
                    type="button"
                    className="bg-bad/8 hover:bg-bad/12 focus-visible:ring-ring flex w-full items-center gap-3 px-4 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
                >
                    <TriangleAlert className="text-bad size-4 shrink-0" />
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
                        <span className="text-bad text-sm font-semibold">{label}</span>
                        <span className="text-muted-foreground truncate text-xs">
                            {t("management.overview.readiness.broken")}
                        </span>
                    </span>
                    <span className="text-muted-foreground hidden text-xs sm:inline">
                        {t(
                            open
                                ? "management.overview.readiness.hide"
                                : "management.overview.readiness.show"
                        )}
                    </span>
                    <ChevronDown
                        className={cn(
                            "text-muted-foreground size-4 shrink-0 transition-transform",
                            open && "rotate-180"
                        )}
                    />
                </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <ul className="divide-y border-t">
                    {unresolved.map((check) => (
                        <CheckRow key={check.id} check={check} />
                    ))}
                </ul>
            </CollapsibleContent>
        </Collapsible>
    );
};
