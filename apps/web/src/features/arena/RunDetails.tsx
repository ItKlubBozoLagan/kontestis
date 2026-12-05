import type { Contest } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import Convert from "ansi-to-html";
import { Download, PenLine, RotateCcw } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { contestQueries, saveBlob } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { submissionQueries, useReevaluateSubmission } from "@/api/submissions";
import { CodeEditor } from "@/components/code/CodeEditor";
import { FILE_EXTENSIONS } from "@/components/code/languages";
import { CopyButton } from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { ClusterMatrix } from "@/features/arena/ClusterMatrix";
import { loadIntoDock } from "@/features/arena/draft";
import { FinalControl } from "@/features/arena/RunList";
import { runTone, toneSoft, toneText, verdictStyle } from "@/features/arena/verdict";
import { useExamFinals } from "@/features/contests/examFinals";
import { ClusterResults } from "@/features/submissions/ClusterResults";
import { useContestAccess } from "@/hooks/useContestAccess";
import { decodeBase64 } from "@/lib/base64";
import { useContestPhase } from "@/lib/clock";
import { formatDateTime } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

const ansi = new Convert({ escapeXML: true, newline: false });

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="bg-card flex flex-col gap-0.5 px-3 py-2.5">
        <dt className="eyebrow">{label}</dt>
        <dd className="truncate font-mono text-sm font-medium tabular-nums">{children}</dd>
    </div>
);

/** In an exam only one submission per task is graded: say whether this is it, or offer to make it. */
const ExamFinalNotice = ({
    contest,
    problemId,
    submissionId,
    running,
}: {
    contest: Contest;
    problemId: bigint;
    submissionId: bigint;
    running: boolean;
}) => {
    const { t } = useTranslation();
    const { byProblem, isPending } = useExamFinals(contest);
    const final = byProblem.get(problemId.toString());
    const isFinal = final?.submission_id === submissionId;

    if (isPending) return null;

    return (
        <div
            className={cn(
                "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm",
                isFinal ? "border-primary/40 bg-primary/8" : "border-partial/40 bg-partial/8"
            )}
        >
            <span>
                {isFinal
                    ? t("problems.exam.thisIsFinal")
                    : t(final ? "problems.exam.otherIsFinal" : "problems.exam.noFinalTitle")}
            </span>
            {(isFinal || running) && <FinalControl submissionId={submissionId} isFinal={isFinal} />}
        </div>
    );
};

/**
 * Everything about one submission: verdict and score, the testcase matrix, per-cluster detail
 * with downloadable files, compiler output and the code. Rendered inside the arena's run
 * inspector and on the standalone `/submission/:id` page.
 */
export const RunDetails = ({
    submissionId,
    onResubmit,
}: {
    submissionId: string;
    /** Called after the code was handed to the submit dock of its problem. */
    onResubmit?: (problemId: bigint) => void;
}) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const { data: submission } = useSuspenseQuery(submissionQueries.detail(submissionId));
    const { data: details } = useSuspenseQuery(submissionQueries.details(submissionId));
    const { data: problem } = useSuspenseQuery(problemQueries.detail(submission.problem_id));
    const { data: contest } = useSuspenseQuery(contestQueries.detail(problem.contest_id));
    const access = useContestAccess(contest);
    const phase = useContestPhase(contest);
    const reevaluate = useReevaluateSubmission();

    const code = useMemo(() => decodeBase64(submission.code), [submission.code]);
    const compilerOutput =
        submission.compiler_output ||
        (submission.verdict === "compilation_error" && "error" in submission
            ? submission.error
            : "");

    const samples = details.filter((it) => it.is_sample);
    const clusters = details.filter((it) => !it.is_sample);
    const canSeeFiles = phase === "finished" || access.canViewPrivate;
    const extension = FILE_EXTENSIONS[submission.language]?.[0] ?? "txt";
    const tone = runTone(submission.verdict, submission.awarded_score, problem.score);
    const Icon = verdictStyle(submission.verdict).icon;
    const mine = submission.user_id === user.id;
    // staff reading someone else's code need to see whose it is; the member list has the names
    const { data: members } = useQuery({
        ...contestQueries.leaderboard(contest.id, true),
        enabled: !mine && access.canViewPrivate,
    });
    const author = members?.find((member) => member.user_id === submission.user_id)?.full_name;

    return (
        <div className="flex flex-col gap-5">
            <header className="flex items-center gap-3">
                <span
                    className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-xl border",
                        toneSoft[tone]
                    )}
                >
                    <Icon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                    <h2 className="truncate text-xl font-semibold tracking-tight">
                        {t(`verdicts.${submission.verdict}`, {
                            defaultValue: submission.verdict,
                        })}
                    </h2>
                    <p className="text-muted-foreground truncate text-sm">
                        <Link
                            to={`/problem/${problem.id}`}
                            className="hover:text-foreground underline-offset-2 hover:underline"
                        >
                            {problem.title}
                        </Link>
                        {" · "}
                        {contest.name}
                        {" · "}
                        {formatDateTime(snowflakeTime(submission.id))}
                    </p>
                    {author && (
                        <p className="truncate text-sm font-medium">
                            {t("submissions.by", { name: author })}
                        </p>
                    )}
                </div>
                <div
                    className={cn("font-mono text-3xl font-semibold tabular-nums", toneText[tone])}
                >
                    {submission.awarded_score}
                    <span className="text-muted-foreground text-lg font-normal">
                        /{problem.score}
                    </span>
                </div>
            </header>

            <dl className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-4">
                <Fact label={t("submissions.table.time")}>{submission.time_used_millis} ms</Fact>
                <Fact label={t("submissions.table.memory")}>
                    {submission.memory_used_megabytes} MiB
                </Fact>
                <Fact label={t("submissions.table.language")}>
                    {t(`programmingLanguages.${submission.language}`)}
                </Fact>
                <Fact label={t("submissions.table.samples")}>
                    {submission.samples_passed === undefined || submission.samples_passed === null
                        ? "–"
                        : submission.samples_passed
                        ? t("submissions.view.samplesPassed")
                        : t("submissions.view.samplesFailed")}
                </Fact>
            </dl>

            {contest.exam && mine && (
                <ExamFinalNotice
                    contest={contest}
                    problemId={problem.id}
                    submissionId={submission.id}
                    running={phase === "running"}
                />
            )}

            {compilerOutput && (
                <section className="flex flex-col gap-2">
                    <h3 className="eyebrow">
                        {submission.verdict === "compilation_error"
                            ? t("submissions.view.compileError")
                            : t("submissions.view.compilerOutput")}
                    </h3>
                    <pre
                        className="bg-muted max-h-80 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre"
                        dangerouslySetInnerHTML={{ __html: ansi.toHtml(compilerOutput) }}
                    />
                </section>
            )}

            {details.length > 0 && (
                <section className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <h3 className="eyebrow">{t("arena.runs.matrix")}</h3>
                        <span className="text-muted-foreground text-xs">
                            {t("arena.runs.legend")}
                        </span>
                    </div>
                    <div className="panel p-3">
                        <ClusterMatrix clusters={details} />
                    </div>
                </section>
            )}

            {samples.length > 0 && (
                <ClusterResults
                    title={t("submissions.view.samples")}
                    clusters={samples}
                    submissionId={submission.id}
                    canSeeFiles={canSeeFiles}
                />
            )}
            {clusters.length > 0 && (
                <ClusterResults
                    title={t("submissions.view.clusters")}
                    clusters={clusters}
                    submissionId={submission.id}
                    canSeeFiles={canSeeFiles}
                />
            )}
            {details.length > 0 && !canSeeFiles && (
                <p className="text-muted-foreground -mt-3 text-xs">
                    {t("submissions.view.hiddenFiles")}
                </p>
            )}

            <section className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="eyebrow">{t("submissions.view.code")}</h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {access.canEdit && (
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={reevaluate.isPending}
                                onClick={() =>
                                    reevaluate.mutate(submission.id, {
                                        onSuccess: () =>
                                            toast.success(t("submissions.view.reevaluating")),
                                    })
                                }
                            >
                                <RotateCcw />
                                {t("submissions.view.reevaluate")}
                            </Button>
                        )}
                        {mine && onResubmit && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    loadIntoDock(problem.id, {
                                        language: submission.language,
                                        code,
                                    });
                                    onResubmit(problem.id);
                                }}
                            >
                                <PenLine />
                                {t("arena.runs.resubmit")}
                            </Button>
                        )}
                        <CopyButton value={code} />
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                saveBlob(
                                    new Blob([code], { type: "text/plain" }),
                                    `submission-${submission.id}.${extension}`
                                )
                            }
                        >
                            <Download />
                            {t("submissions.view.downloadCode")}
                        </Button>
                    </div>
                </div>
                <CodeEditor
                    value={code}
                    readOnly
                    language={submission.language === "output-only" ? "plain" : submission.language}
                    minHeight="120px"
                    maxHeight="none"
                    className="rounded-lg text-[13px]"
                />
            </section>
        </div>
    );
};
