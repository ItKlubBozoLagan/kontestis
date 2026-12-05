import type { Contest, ContestMemberWithInfo, ContestQuestion } from "@kontestis/models";
import { CheckCircle2 } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { Ring } from "@/components/common/Ring";
import {
    type ActivityBucket,
    activityBuckets,
    shortAge,
    submitters,
} from "@/features/management/overview/stats";
import type { FeedSubmission } from "@/features/management/overview/useContestSubmissions";
import { lastActivity, needsReply } from "@/features/management/shared/questions";
import { useCoarseNow } from "@/hooks/useNow";
import { formatClock, urgencyBar, urgencyText, useContestClock } from "@/lib/clock";
import { contestEnd } from "@/lib/contest";
import { formatDateTime, formatSeconds, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Someone who submitted this recently counts as active. */
const ACTIVE_WINDOW = 15 * 60_000;
const DAY = 86_400_000;

/** Slices the contest window is cut into for the activity bars. */
export const ACTIVITY_BUCKETS = 24;

/** A number sized to be read from the back of the room. */
export const vitalNumber = "font-mono text-3xl leading-none font-semibold tabular-nums lg:text-4xl";

/**
 * The first, wider cell of a strip — the clock, or what replaces it once the contest is over —
 * on the dotted backdrop: full width on a phone, a column from `lg` up.
 */
export const LeadCell = ({ children }: { children: ReactNode }) => (
    <div className="relative col-span-3 flex flex-col justify-between gap-3 border-b p-4 lg:col-span-1 lg:border-r lg:border-b-0 lg:p-5">
        <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        {children}
    </div>
);

/**
 * The row of vital signs that opens every phase of the overview: one wide lead cell (the clock,
 * or the winner once it is over) and three numbers. The same shape before, during and after, so
 * the organiser's eyes always land in the same place.
 */
export const VitalStrip = ({ children }: { children: ReactNode }) => (
    <section className="panel grid grid-cols-3 overflow-hidden lg:grid-cols-[minmax(0,1.35fr)_repeat(3,minmax(0,1fr))]">
        {children}
    </section>
);

export const Vital = ({
    label,
    hint,
    title,
    className,
    children,
}: {
    label: string;
    hint?: ReactNode;
    title?: string;
    className?: string;
    children: ReactNode;
}) => (
    <div title={title} className={cn("flex min-w-0 flex-col gap-2.5 p-4 lg:p-5", className)}>
        <span className="eyebrow line-clamp-2 break-words sm:truncate">{label}</span>
        <div className="flex min-h-11 items-center gap-3">{children}</div>
        <span className="text-muted-foreground line-clamp-2 text-xs">{hint}</span>
    </div>
);

/**
 * The one number everybody in the room keeps checking, sized accordingly: the time left while
 * the contest runs (with the elapsed share as a bar), the countdown to the start before it.
 */
export const PhaseClock = ({ contest }: { contest: Contest }) => {
    const { t } = useTranslation();
    const clock = useContestClock(contest);
    const running = clock.phase === "running";
    const end = new Date(clock.end);
    const edge = running ? end : contest.start_time;

    return (
        <LeadCell>
            <div className="relative flex items-baseline justify-between gap-3">
                <span
                    className={cn(
                        "eyebrow flex items-center gap-1.5",
                        running ? "text-ok" : "text-partial"
                    )}
                >
                    <span
                        className={cn(
                            "size-1.5 rounded-full",
                            running ? "bg-ok animate-breathe" : "bg-partial"
                        )}
                    />
                    {t(`contests.clock.${clock.phase}`)}
                </span>
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                    {t(running ? "contests.clock.endsAt" : "contests.clock.startsAt", {
                        time: clock.remaining < DAY ? formatTime(edge) : formatDateTime(edge),
                    })}
                </span>
            </div>
            <span
                role="timer"
                className={cn(
                    "relative font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl",
                    urgencyText[clock.urgency],
                    clock.urgency === "critical" && "animate-breathe"
                )}
            >
                {formatClock(clock.remaining)}
            </span>
            {running ? (
                <div
                    role="progressbar"
                    aria-label={t("contests.clock.elapsed")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(clock.progress * 100)}
                    className="bg-muted relative h-1.5 overflow-hidden rounded-full"
                >
                    <div
                        className={cn(
                            "h-full rounded-full transition-[width] duration-1000 ease-linear",
                            urgencyBar[clock.urgency]
                        )}
                        style={{ width: `${Math.min(100, clock.progress * 100)}%` }}
                    />
                </div>
            ) : (
                <span className="text-muted-foreground relative font-mono text-xs tabular-nums">
                    {formatDateTime(contest.start_time)}
                    {" → "}
                    {formatTime(end)}
                    {" · "}
                    {formatSeconds(contest.duration_seconds)}
                </span>
            )}
        </LeadCell>
    );
};

/**
 * The contest as a row of bars, one per slice of its duration: how tall is how many
 * submissions came in, the green part is how many of them were accepted. Slices still ahead are
 * dimmed, so the bars also show where in the contest we are.
 */
export const ActivityBars = ({
    buckets,
    current = buckets.length,
    className,
}: {
    buckets: ActivityBucket[];
    /** Index of the slice the contest is in right now; everything after it is dimmed. */
    current?: number;
    className?: string;
}) => {
    const peak = Math.max(1, ...buckets.map((bucket) => bucket.total));

    return (
        <span aria-hidden className={cn("flex h-10 min-w-0 flex-1 items-end gap-0.5", className)}>
            {buckets.map((bucket, index) => (
                <span
                    key={index}
                    className={cn(
                        "flex min-w-0 flex-1 flex-col-reverse overflow-hidden rounded-[2px]",
                        index > current && "opacity-40"
                    )}
                    style={{
                        height:
                            bucket.total === 0
                                ? 2
                                : `${Math.max(12, (bucket.total / peak) * 100)}%`,
                    }}
                >
                    {bucket.total === 0 ? (
                        <span className="bg-border h-full" />
                    ) : (
                        <>
                            <span
                                className="bg-ok"
                                style={{ height: `${(bucket.accepted / bucket.total) * 100}%` }}
                            />
                            <span className="bg-muted-foreground/45 flex-1" />
                        </>
                    )}
                </span>
            ))}
        </span>
    );
};

/** The line under the waiting count: how long the longest wait is, or why there is none. */
const useWaitingHint = (threads: ContestQuestion[] | undefined, hidden: boolean, now: number) => {
    const { t } = useTranslation();
    const waiting = (threads ?? []).filter(needsReply);

    if (hidden) return t("management.overview.control.vitals.noAccess");

    if (!threads) return;

    if (waiting.length > 0)
        return t("management.overview.control.vitals.oldest", {
            time: shortAge(
                now - Math.min(now, ...waiting.map((thread) => lastActivity(thread).getTime()))
            ),
        });

    return threads.length > 0
        ? t("management.overview.control.vitals.allAnswered", { count: threads.length })
        : t("management.overview.control.vitals.noQuestions");
};

const WaitingVital = ({
    threads,
    hidden,
    now,
}: {
    threads?: ContestQuestion[];
    /** The viewer may not read questions at all. */
    hidden: boolean;
    now: number;
}) => {
    const { t } = useTranslation();
    const hint = useWaitingHint(threads, hidden, now);
    const waiting = (threads ?? []).filter(needsReply).length;

    return (
        <Vital label={t("management.overview.control.vitals.waiting")} hint={hint}>
            <span className={cn(vitalNumber, waiting > 0 && "text-partial")}>
                {threads ? waiting : "–"}
            </span>
            {threads && waiting === 0 && (
                <CheckCircle2 className="text-ok hidden size-5 sm:block" />
            )}
        </Vital>
    );
};

/**
 * The control room's vital signs, in the order an organiser asks about them: how long is left,
 * are people still working, is the judge busy, is anyone waiting for us. One strip, big
 * numbers, readable from across the room.
 */
export const Vitals = ({
    contest,
    members,
    submissions,
    pending,
    threads,
    canViewQuestions,
}: {
    contest: Contest;
    members: ContestMemberWithInfo[];
    submissions: FeedSubmission[];
    /** Submissions are still loading: numbers derived from them aren't known yet. */
    pending: boolean;
    threads?: ContestQuestion[];
    canViewQuestions: boolean;
}) => {
    const { t } = useTranslation();
    const now = useCoarseNow(15_000);
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);

    const buckets = useMemo(
        () => activityBuckets(submissions, start, end, ACTIVITY_BUCKETS),
        [submissions, start, end]
    );
    const submitted = useMemo(() => submitters(submissions, members), [submissions, members]);
    const active = submitters(submissions, members, now - ACTIVE_WINDOW);
    const recent = submissions.filter((submission) => submission.at >= now - ACTIVE_WINDOW).length;

    return (
        <VitalStrip>
            <PhaseClock contest={contest} />
            <Vital
                label={t("management.overview.control.vitals.active")}
                title={t("management.overview.control.vitals.activeTitle")}
                hint={
                    !pending &&
                    (members.length === 0
                        ? t("management.overview.noStandings")
                        : t("management.overview.control.vitals.submitted", {
                              submitted,
                              count: members.length,
                          }))
                }
                className="border-r"
            >
                <Ring
                    ratio={members.length > 0 ? active / members.length : 0}
                    size={44}
                    stroke={5}
                    color="var(--ok)"
                    className="hidden sm:inline-flex"
                />
                <span className={vitalNumber}>
                    {pending ? "–" : active}
                    <span className="text-muted-foreground text-base font-normal">
                        {" / "}
                        {members.length}
                    </span>
                </span>
            </Vital>
            <Vital
                label={t("management.overview.control.vitals.submissions")}
                hint={!pending && t("management.overview.control.vitals.recent", { count: recent })}
                className="border-r"
            >
                <span className={vitalNumber}>{pending ? "–" : submissions.length}</span>
                <ActivityBars
                    buckets={buckets}
                    current={Math.floor(((now - start) / (end - start)) * ACTIVITY_BUCKETS)}
                    className="hidden max-w-44 sm:flex"
                />
            </Vital>
            <WaitingVital threads={threads} hidden={!canViewQuestions} now={now} />
        </VitalStrip>
    );
};
