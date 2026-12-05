import type { Submission } from "@kontestis/models";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import AnsiToHtml from "ansi-to-html";
import { ArrowRight, BookOpen, ExternalLink, PartyPopper } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { contestQueries } from "@/api/contests";
import { problemQueries, type VisibleProblem } from "@/api/problems";
import { submissionQueries, useReviewFinalSubmission } from "@/api/submissions";
import { VerdictBadge } from "@/components/badges/VerdictBadge";
import { CodeEditor } from "@/components/code/CodeEditor";
import { CopyButton } from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { ClusterMatrix } from "@/features/arena/ClusterMatrix";
import { problemLetter } from "@/features/arena/model";
import { runTone, toneText } from "@/features/arena/verdict";
import { GradeForm } from "@/features/management/results/GradeForm";
import {
    type ParticipantResult,
    type ReviewItem,
    reviewPosition,
} from "@/features/management/results/model";
import { TaskTile } from "@/features/management/results/parts";
import { type PassProgress, ReviewBar } from "@/features/management/results/ReviewBar";
import { useReviewQueue } from "@/features/management/results/useExamResults";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useHotkeys } from "@/hooks/useHotkeys";
import { usePageTitle } from "@/hooks/usePageTitle";
import { decodeBase64 } from "@/lib/base64";
import { formatDateTime } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

const ansi = new AnsiToHtml({ escapeXML: true, newline: false });

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="bg-card flex min-w-0 flex-col gap-1 px-3 py-2.5">
        <dt className="eyebrow">{label}</dt>
        <dd className="truncate font-mono text-sm font-medium tabular-nums">{children}</dd>
    </div>
);

/** What the evaluator made of the submission: the starting point for the grader's own number. */
const Evaluation = ({
    submission,
    problem,
}: {
    submission: Submission;
    problem: VisibleProblem;
}) => {
    const { t } = useTranslation();
    const { data: clusters } = useQuery(submissionQueries.details(submission.id));
    const tone = runTone(submission.verdict, submission.awarded_score, problem.score);

    return (
        <section className="flex flex-col gap-2">
            <h2 className="eyebrow px-1">{t("management.review.evaluation")}</h2>
            <dl className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.5fr)] [&>div:last-child]:col-span-2 sm:[&>div:last-child]:col-span-1">
                <Fact label={t("management.review.automatic")}>
                    <span className={cn("font-semibold", toneText[tone])}>
                        {submission.awarded_score}
                    </span>
                    <span className="text-muted-foreground font-normal"> / {problem.score}</span>
                </Fact>
                <Fact label={t("submissions.table.verdict")}>
                    <VerdictBadge verdict={submission.verdict} className="font-sans" />
                </Fact>
                <Fact label={t("submissions.table.time")}>{submission.time_used_millis} ms</Fact>
                <Fact label={t("submissions.table.memory")}>
                    {submission.memory_used_megabytes} MiB
                </Fact>
                <Fact label={t("submissions.table.submitted")}>
                    {formatDateTime(snowflakeTime(submission.id))}
                </Fact>
            </dl>
            {clusters && clusters.length > 0 && (
                <div className="panel p-3">
                    <ClusterMatrix clusters={clusters} />
                </div>
            )}
        </section>
    );
};

const SourceCode = ({ submission }: { submission: Submission }) => {
    const { t } = useTranslation();
    const code = useMemo(() => decodeBase64(submission.code), [submission.code]);
    const compilerOutput =
        submission.compiler_output ||
        (submission.verdict === "compilation_error" && "error" in submission
            ? submission.error
            : "");

    return (
        <>
            {compilerOutput && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{t("submissions.view.compilerOutput")}</h2>
                    <pre
                        className="bg-muted max-h-80 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre"
                        dangerouslySetInnerHTML={{ __html: ansi.toHtml(compilerOutput) }}
                    />
                </section>
            )}
            <section className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h2 className="eyebrow flex items-center gap-2">
                        {t("submissions.view.code")}
                        <span className="text-foreground tracking-normal normal-case">
                            {t(`programmingLanguages.${submission.language}`, {
                                defaultValue: submission.language,
                            })}
                        </span>
                    </h2>
                    <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" asChild>
                            <Link to={`/submission/${submission.id}`}>
                                <ExternalLink />
                                {t("management.review.openSubmission")}
                            </Link>
                        </Button>
                        <CopyButton value={code} />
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
        </>
    );
};

/** Who and what is being graded, with the participant's other tasks one click away. */
const Subject = ({
    name,
    problem,
    letter,
    row,
    currentId,
    resultsHref,
}: {
    name: string | undefined;
    problem: VisibleProblem;
    letter: string | undefined;
    /** The participant's whole exam; missing for someone outside the ranking (staff). */
    row: ParticipantResult | undefined;
    currentId: bigint;
    resultsHref: string;
}) => {
    const { t } = useTranslation();

    return (
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 flex-col gap-1.5">
                <span className="eyebrow">{t("management.review.title")}</span>
                <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words">
                    {name ?? t("management.questions.unknownMember")}
                </h1>
                <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    {letter && (
                        <span className="bg-secondary text-foreground flex size-6 items-center justify-center rounded-md font-mono text-xs font-semibold">
                            {letter}
                        </span>
                    )}
                    <span className="text-foreground font-medium">{problem.title}</span>
                    <span className="font-mono tabular-nums">
                        {t("management.review.worth", { count: problem.score })}
                    </span>
                    <Link
                        to={`/problem/${problem.id}`}
                        className="hover:text-foreground flex items-center gap-1 underline-offset-2 hover:underline"
                    >
                        <BookOpen className="size-3.5" />
                        {t("management.review.openTask")}
                    </Link>
                </p>
            </div>
            {row && (
                <div className="flex flex-col gap-1.5 sm:items-end">
                    <Link
                        to={resultsHref}
                        className="text-muted-foreground hover:text-foreground text-xs underline-offset-2 hover:underline"
                    >
                        {t("management.review.allTasks", {
                            points: row.points,
                            max: row.maxScore,
                        })}
                    </Link>
                    <span className="flex flex-wrap gap-1">
                        {row.tasks.map((task) => (
                            <TaskTile
                                key={task.problem.id.toString()}
                                task={task}
                                current={task.final?.id === currentId}
                            />
                        ))}
                    </span>
                </div>
            )}
        </header>
    );
};

/** What comes after this submission: the next one waiting, or the end of the pass. */
const Onward = ({
    next,
    left,
    resultsHref,
}: {
    next: ReviewItem | undefined;
    left: number;
    resultsHref: string;
}) => {
    const { t } = useTranslation();

    if (!next)
        return left > 0 ? null : (
            <div className="border-ok/40 bg-ok/8 flex flex-col gap-2 rounded-xl border p-4">
                <p className="flex items-center gap-2 text-sm font-medium">
                    <PartyPopper className="text-ok size-4 shrink-0" />
                    {t("management.review.done")}
                </p>
                <Button variant="outline" size="sm" asChild className="w-fit">
                    <Link to={resultsHref}>{t("management.review.toResults")}</Link>
                </Button>
            </div>
        );

    return (
        <Link
            to={`/review/${next.final.id}`}
            className="panel hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-4 py-3 outline-none focus-visible:ring-2"
        >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="eyebrow">{t("management.review.upNext")}</span>
                <span className="truncate text-sm font-medium">{next.member.full_name}</span>
                <span className="text-muted-foreground truncate text-xs">
                    {problemLetter(next.task.index)} · {next.task.problem.title}
                </span>
            </span>
            <kbd className="kbd hidden lg:inline-flex">N</kbd>
            <ArrowRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
    );
};

const Keys = () => {
    const { t } = useTranslation();

    return (
        <ul className="text-muted-foreground hidden flex-wrap gap-x-3 gap-y-1.5 px-1 text-xs lg:flex">
            <li className="flex items-center gap-1">
                <kbd className="kbd">J</kbd>
                <kbd className="kbd">K</kbd>
                {t("management.review.keys.step")}
            </li>
            <li className="flex items-center gap-1">
                <kbd className="kbd">N</kbd>
                {t("management.review.keys.next")}
            </li>
            <li className="flex items-center gap-1">
                <kbd className="kbd">E</kbd>
                {t("management.review.keys.score")}
            </li>
        </ul>
    );
};

/**
 * One stop of the grading pass: a participant's final submission for one task with what the
 * evaluator made of it, next to the grader's decision. Saving moves straight on to the next
 * submission that is still waiting, so a class is graded without going back to a list.
 */
export const FinalSubmissionReviewPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const scoreInput = useRef<HTMLInputElement>(null);
    const { finalSubmissionId = "0" } = useParams<{ finalSubmissionId: string }>();
    const { data: final } = useSuspenseQuery(submissionQueries.final(finalSubmissionId));
    const { data: submission } = useSuspenseQuery(submissionQueries.detail(final.submission_id));
    const { data: problem } = useSuspenseQuery(problemQueries.detail(submission.problem_id));
    const { data: contest } = useSuspenseQuery(contestQueries.detail(final.contest_id));
    const { data: everyone } = useQuery(contestQueries.leaderboard(final.contest_id, true));
    const { canEdit } = useContestAccess(contest);
    const pass = useReviewQueue(final.contest_id);

    const name = everyone?.find((member) => member.user_id === final.user_id)?.full_name;
    const position = useMemo(() => pass && reviewPosition(pass.queue, final.id), [pass, final.id]);
    const row = pass?.rows.find((it) => it.member.user_id === final.user_id);
    const taskIndex = pass?.problems.findIndex((it) => it.id === problem.id) ?? -1;
    const resultsHref = `/management/${final.contest_id}/results`;

    usePageTitle(`${name ?? t("management.review.title")} · ${problem.title}`);

    const progress: PassProgress | undefined = pass &&
        position && {
            place: position.index + 1,
            total: pass.queue.length,
            reviewed: pass.queue.length - position.left,
            previous: position.previous,
            next: position.next,
        };

    // have the next stop ready, so moving on is instant
    const upcoming = position?.nextUnreviewed?.final;

    useEffect(() => {
        if (!upcoming) return;

        void queryClient.prefetchQuery(submissionQueries.final(upcoming.id));
        void queryClient.prefetchQuery(submissionQueries.detail(upcoming.submission_id));
        void queryClient.prefetchQuery(problemQueries.detail(upcoming.problem_id));
    }, [upcoming, queryClient]);

    const open = (item: ReviewItem | undefined) =>
        item && void navigate(`/review/${item.final.id}`);

    const review = useReviewFinalSubmission();
    const save = (score: number, reviewed: boolean) =>
        review.mutate(
            { finalSubmissionId: final.id, final_score: score, reviewed },
            {
                onSuccess: () => {
                    toast.success(
                        t(
                            reviewed
                                ? "management.review.grade.savedReviewed"
                                : final.reviewed
                                ? "management.review.grade.reopened"
                                : "management.review.grade.saved"
                        )
                    );

                    // on to whoever is still waiting; the last one stays to say it is done
                    if (reviewed) open(position?.nextUnreviewed);
                },
            }
        );

    useHotkeys({
        j: () => open(position?.next),
        k: () => open(position?.previous),
        n: () => open(position?.nextUnreviewed),
        e: (event) => {
            event.preventDefault();
            scoreInput.current?.focus();
            scoreInput.current?.select();
        },
    });

    return (
        <div className="flex flex-col gap-6">
            <ReviewBar resultsHref={resultsHref} contestName={contest.name} progress={progress} />
            <Subject
                name={name}
                problem={problem}
                letter={taskIndex === -1 ? undefined : problemLetter(taskIndex)}
                row={row}
                currentId={final.id}
                resultsHref={`${resultsHref}/${final.user_id}`}
            />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                <div className="flex min-w-0 flex-col gap-6">
                    <Evaluation submission={submission} problem={problem} />
                    <SourceCode submission={submission} />
                </div>
                <aside className="flex flex-col gap-3 lg:sticky lg:top-16">
                    <GradeForm
                        key={`${final.id}-${final.final_score}-${final.reviewed}`}
                        final={final}
                        automatic={submission.awarded_score}
                        max={problem.score}
                        canGrade={canEdit}
                        saving={review.isPending}
                        hasNext={!!position?.nextUnreviewed}
                        onSave={save}
                        scoreRef={scoreInput}
                    />
                    {position && (
                        <Onward
                            next={position.nextUnreviewed}
                            left={position.left}
                            resultsHref={resultsHref}
                        />
                    )}
                    <Keys />
                </aside>
            </div>
        </div>
    );
};
