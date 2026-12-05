import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Skeleton } from "@/components/ui/skeleton";
import { problemLetter } from "@/features/arena/model";
import { runTone, toneSoft, toneText, verdictStyle } from "@/features/arena/verdict";
import { shortAge } from "@/features/management/overview/stats";
import type { FeedSubmission } from "@/features/management/overview/useContestSubmissions";
import { useCoarseNow } from "@/hooks/useNow";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const FEED_SIZE = 40;

const FeedRow = ({ submission, now }: { submission: FeedSubmission; now: number }) => {
    const { t } = useTranslation();
    const { problem } = submission;
    // a rejudge in progress makes the stored verdict stale
    const verdict = submission.reevaluation ? "pending" : submission.verdict;
    const tone = submission.reevaluation
        ? "pending"
        : runTone(submission.verdict, submission.awarded_score, problem.score);
    const Icon = verdictStyle(verdict).icon;
    const at = new Date(submission.at);

    return (
        <li className="animate-rise relative">
            <Link
                to={`/submission/${submission.id}`}
                className="hover:bg-muted/50 focus-visible:ring-ring flex items-center gap-2.5 px-4 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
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
                    <span className="truncate text-sm font-medium">{submission.full_name}</span>
                    <span className="text-muted-foreground truncate text-xs">
                        <span className="text-foreground font-mono font-semibold">
                            {problemLetter(submission.index)}
                        </span>{" "}
                        {problem.title}
                        {" · "}
                        {t(`verdicts.${verdict}`, { defaultValue: verdict })}
                    </span>
                </span>
                <span
                    className={cn(
                        "shrink-0 font-mono text-sm font-semibold tabular-nums",
                        toneText[tone]
                    )}
                >
                    {submission.awarded_score}
                    <span className="text-muted-foreground font-normal">/{problem.score}</span>
                </span>
                <time
                    dateTime={at.toISOString()}
                    title={formatDateTime(at)}
                    className="text-muted-foreground w-8 shrink-0 text-right font-mono text-[11px] tabular-nums"
                >
                    {shortAge(now - submission.at)}
                </time>
            </Link>
            {submission.reevaluation && (
                <div className="scanline absolute inset-x-0 bottom-0 h-0.5" />
            )}
        </li>
    );
};

/**
 * What the judge is seeing right now: the newest submissions of the whole contest, each a
 * verdict-toned row (who, which problem, what happened, how long ago) that opens the
 * submission. In the control room's three-column layout the list fills the column and scrolls
 * inside it, so a busy contest never pushes the rest of the room off screen.
 */
export const SubmissionFeed = ({
    submissions,
    pending,
    className,
}: {
    submissions: FeedSubmission[];
    pending: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const now = useCoarseNow(10_000);
    const recent = submissions.slice(0, FEED_SIZE);

    return (
        <section className={cn("panel flex flex-col overflow-hidden", className)}>
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
                <h2 className="eyebrow">
                    {t("management.overview.control.feed.title")}
                    {submissions.length > 0 && (
                        <span className="ml-1.5 opacity-70">{submissions.length}</span>
                    )}
                </h2>
                <span className="eyebrow text-ok flex items-center gap-1.5">
                    <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                    {t("management.overview.control.feed.live")}
                </span>
            </header>
            {pending && recent.length === 0 ? (
                <div className="flex flex-col gap-2 border-t p-4">
                    {Array.from({ length: 5 }, (_, index) => (
                        <Skeleton key={index} className="h-9 w-full" />
                    ))}
                </div>
            ) : recent.length === 0 ? (
                <p className="text-muted-foreground border-t px-4 py-8 text-center text-sm">
                    {t("management.overview.control.feed.empty")}
                </p>
            ) : (
                <div className="relative min-h-0 flex-1 border-t">
                    <ol
                        aria-live="off"
                        className="max-h-[30rem] divide-y overflow-y-auto xl:absolute xl:inset-0 xl:max-h-none"
                    >
                        {recent.map((submission) => (
                            <FeedRow
                                key={submission.id.toString()}
                                submission={submission}
                                now={now}
                            />
                        ))}
                    </ol>
                </div>
            )}
        </section>
    );
};
