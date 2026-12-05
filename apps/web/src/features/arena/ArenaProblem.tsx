import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clock3, Code2, Cpu, MemoryStick, Send } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { problemQueries, type VisibleProblem } from "@/api/problems";
import { submissionQueries } from "@/api/submissions";
import { TagBadge } from "@/components/badges/TagBadge";
import { Ring } from "@/components/common/Ring";
import { Button } from "@/components/ui/button";
import { useArena } from "@/features/arena/context";
import { SOURCE_LIMIT_LABEL } from "@/features/arena/draft";
import {
    problemLetter,
    problemStatus,
    scoreRatio,
    statusText,
    statusVar,
} from "@/features/arena/model";
import { RunList } from "@/features/arena/RunList";
import { ReaderSettings, Statement } from "@/features/arena/Statement";
import { SubmitDock } from "@/features/arena/SubmitDock";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";

const Limit = ({
    icon: Icon,
    label,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    label: string;
    children: ReactNode;
}) => (
    <span className="flex items-center gap-1.5" title={label}>
        <Icon className="size-3.5" />
        <span className="sr-only">{label}</span>
        {children}
    </span>
);

/** Where the viewer stands on this problem: best score (or, in an exam, the chosen final). */
const Standing = ({ problem }: { problem: VisibleProblem }) => {
    const { t } = useTranslation();
    const { contest, scores, finals, phase, access } = useArena();
    // derived from the polled run list so it moves the moment an evaluation finishes
    const { data: runs } = useQuery(submissionQueries.byProblem(problem.id));
    const key = problem.id.toString();
    const fromRuns = runs?.reduce<number | undefined>(
        (max, run) => (run.completed ? Math.max(max ?? 0, run.awarded_score) : max),
        undefined
    );
    const final = finals.get(key);
    const best = contest.exam
        ? final?.final_score
        : fromRuns === undefined
        ? scores[key]
        : Math.max(fromRuns, scores[key] ?? 0);
    const status = problemStatus(best, problem.score);

    return (
        <div className="flex items-center gap-3.5 px-1">
            <Ring
                ratio={scoreRatio(best, problem.score)}
                size={52}
                stroke={5}
                color={contest.exam && final ? "var(--primary)" : statusVar[status]}
            >
                <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {Math.round(scoreRatio(best, problem.score) * 100)}%
                </span>
            </Ring>
            <div className="flex min-w-0 flex-col">
                <span className="eyebrow">
                    {contest.exam
                        ? t("problems.exam.finalLabel")
                        : t("problems.individual.bestScore")}
                </span>
                <span className="font-mono text-2xl leading-tight font-semibold tabular-nums">
                    <span className={cn(!contest.exam && statusText[status])}>{best ?? "–"}</span>
                    <span className="text-muted-foreground text-base font-normal">
                        {" / "}
                        {problem.score}
                    </span>
                </span>
                {contest.exam && !final && (access.isRegistered || phase === "finished") && (
                    <span className="text-partial text-xs">
                        {phase === "running"
                            ? t("problems.exam.noFinalHint")
                            : t("problems.exam.noFinalOver")}
                    </span>
                )}
            </div>
        </div>
    );
};

/**
 * A problem inside the arena: the statement gets the reading column, and a dock on the right
 * holds everything about *my* attempt — standing, submit, and the live run feed. Both scroll
 * independently on desktop, so the samples and the verdict can be on screen together.
 */
export const ArenaProblem = () => {
    const { t } = useTranslation();
    const { problemId = "0" } = useParams();
    const { problems } = useArena();
    const { data: problem } = useSuspenseQuery(problemQueries.detail(problemId));
    const index = problems.findIndex((it) => it.id === problem.id);
    const previous = index > 0 ? problems[index - 1] : undefined;
    const next = index !== -1 && index < problems.length - 1 ? problems[index + 1] : undefined;
    const key = problem.id.toString();

    usePageTitle(problem.title);

    return (
        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,26vw)] lg:overflow-hidden">
            <article key={key} className="lg:overflow-y-auto">
                <div className="animate-rise mx-auto flex max-w-[52rem] flex-col gap-6 px-5 py-6 sm:px-10 lg:py-9">
                    <header className="flex items-start gap-3.5">
                        {index !== -1 && (
                            <span className="bg-secondary flex size-10 shrink-0 items-center justify-center rounded-xl font-mono text-lg font-semibold">
                                {problemLetter(index)}
                            </span>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <h1 className="text-2xl leading-tight font-semibold tracking-tight break-words sm:text-[1.75rem]">
                                {problem.title}
                            </h1>
                            <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs">
                                <Limit icon={Clock3} label={t("problems.individual.limits.time")}>
                                    {problem.time_limit_millis} ms
                                </Limit>
                                <Limit
                                    icon={MemoryStick}
                                    label={t("problems.individual.limits.memory")}
                                >
                                    {problem.memory_limit_megabytes} MiB
                                </Limit>
                                <Limit
                                    icon={Code2}
                                    label={t("problems.individual.limits.sourceSize")}
                                >
                                    {SOURCE_LIMIT_LABEL}
                                </Limit>
                                {problem.evaluation_variant !== "plain" && (
                                    <Limit
                                        icon={Cpu}
                                        label={t("problems.individual.limits.variant")}
                                    >
                                        {t(`evaluationVariants.${problem.evaluation_variant}`)}
                                    </Limit>
                                )}
                                {problem.tags.length > 0 && (
                                    <span className="flex flex-wrap gap-1">
                                        {[...problem.tags].sort().map((tag) => (
                                            <TagBadge key={tag} tag={tag} />
                                        ))}
                                    </span>
                                )}
                            </div>
                        </div>
                        <Button asChild size="sm" className="lg:hidden">
                            <a href="#dock">
                                <Send />
                                {t("problems.individual.submit.jump")}
                            </a>
                        </Button>
                        <ReaderSettings />
                    </header>

                    <Statement>{problem.description}</Statement>

                    {(previous || next) && (
                        <nav className="mt-4 flex items-stretch justify-between gap-3 border-t pt-5">
                            {previous ? (
                                <Link
                                    to={`/problem/${previous.id}`}
                                    className="hover:bg-secondary/60 text-muted-foreground hover:text-foreground flex min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-sm"
                                >
                                    <ArrowLeft className="size-4 shrink-0" />
                                    <span className="font-mono font-semibold">
                                        {problemLetter(index - 1)}
                                    </span>
                                    <span className="truncate">{previous.title}</span>
                                    <kbd className="kbd hidden sm:inline-flex">[</kbd>
                                </Link>
                            ) : (
                                <span />
                            )}
                            {next && (
                                <Link
                                    to={`/problem/${next.id}`}
                                    className="hover:bg-secondary/60 text-muted-foreground hover:text-foreground flex min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-sm"
                                >
                                    <kbd className="kbd hidden sm:inline-flex">]</kbd>
                                    <span className="font-mono font-semibold">
                                        {problemLetter(index + 1)}
                                    </span>
                                    <span className="truncate">{next.title}</span>
                                    <ArrowRight className="size-4 shrink-0" />
                                </Link>
                            )}
                        </nav>
                    )}
                </div>
            </article>
            <aside
                id="dock"
                className="bg-muted/30 scroll-mt-4 border-t lg:overflow-y-auto lg:border-t-0 lg:border-l"
            >
                <div className="flex flex-col gap-4 p-4">
                    <Standing problem={problem} />
                    <SubmitDock key={`dock-${key}`} problem={problem} />
                    <RunList key={`runs-${key}`} problem={problem} />
                </div>
            </aside>
        </div>
    );
};
