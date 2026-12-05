import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    CircleDashed,
    Clock3,
    Info,
    PartyPopper,
} from "lucide-react";
import { type KeyboardEvent, type RefObject, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { ThreadChat } from "@/components/contest/ThreadChat";
import { Button } from "@/components/ui/button";
import { Waited } from "@/features/management/questions/QuestionList";
import type { QueueRow } from "@/features/management/questions/queue";
import { askedAt, lastActivity } from "@/features/management/shared/questions";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSeenStore } from "@/stores/seen";

/**
 * Router state for "open this thread to answer it": set when a thread is reached through "next
 * waiting", so the cursor lands in the reply box and the answer can be typed straight away.
 */
export const REPLY = { reply: true } as const;

const chip =
    "flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium";

const Status = ({ row, live }: { row: QueueRow; live: boolean }) => {
    const { t } = useTranslation();

    if (!row.waiting)
        return (
            <span className={cn(chip, "border-ok/40 bg-ok/12 text-ok")}>
                <CheckCircle2 className="size-3.5" />
                {t("management.questions.replied")}
            </span>
        );

    // once the contest is over nobody is sitting there waiting any more
    if (!live)
        return (
            <span className={cn(chip, "text-muted-foreground")}>
                <CircleDashed className="size-3.5" />
                {t("management.questions.notAnswered")}
            </span>
        );

    return (
        <span className={cn(chip, "border-partial/40 bg-partial/12 text-partial")}>
            <Clock3 className="size-3.5" />
            {t("management.questions.waitingFor")}
            <Waited since={lastActivity(row.thread)} />
        </span>
    );
};

/** What to do once this thread is dealt with: the next person waiting, or the all-clear. */
const NextUp = ({
    row,
    next,
    waitingCount,
    base,
    link,
}: {
    row: QueueRow;
    next: QueueRow | undefined;
    waitingCount: number;
    base: string;
    link: RefObject<HTMLAnchorElement | null>;
}) => {
    const { t } = useTranslation();

    if (!next)
        return row.waiting ? null : (
            <p className="text-muted-foreground flex items-center gap-2 px-1 text-sm">
                <PartyPopper className="text-ok size-4" />
                {t("management.questions.allAnswered")}
            </p>
        );

    return (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
            <p className="text-muted-foreground min-w-0 text-sm">
                {t(
                    row.waiting
                        ? "management.questions.othersWaiting"
                        : "management.questions.stillWaiting",
                    { count: waitingCount - Number(row.waiting) }
                )}
            </p>
            <Button asChild size="sm" variant={row.waiting ? "outline" : "default"}>
                <Link ref={link} to={`${base}/${next.thread.id}`} state={REPLY}>
                    <span className="max-w-40 truncate">
                        {t("management.questions.next", { name: next.author })}
                    </span>
                    <ArrowRight />
                    <kbd
                        className={cn(
                            "kbd hidden lg:inline-flex",
                            !row.waiting &&
                                "border-primary-foreground/30 text-primary-foreground bg-transparent"
                        )}
                    >
                        N
                    </kbd>
                </Link>
            </Button>
        </div>
    );
};

/** Escape leaves the reply box, handing the keyboard back to the queue's shortcuts. */
const leaveReplyOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && event.target instanceof HTMLTextAreaElement) event.target.blur();
};

/**
 * Keeps the keyboard where the work is. Arriving through "next waiting" focuses the reply box;
 * once the reply has gone out the focus moves on to "next", so a burst of questions is
 * answer, Enter, answer — and Escape lets go of the reply box for J/K again.
 */
const useReplyFlow = (waiting: boolean) => {
    const root = useRef<HTMLDivElement>(null);
    const next = useRef<HTMLAnchorElement>(null);
    const wasWaiting = useRef(waiting);
    const { state } = useLocation();
    const wantsReply = (state as { reply?: boolean } | null)?.reply === true;

    useEffect(() => {
        if (wantsReply) root.current?.querySelector("textarea")?.focus({ preventScroll: true });
    }, [wantsReply]);

    useEffect(() => {
        const answered = wasWaiting.current && !waiting;
        const field = root.current?.querySelector("textarea");

        wasWaiting.current = waiting;

        // an empty box means it was our reply that went out, not a colleague's while we type
        if (answered && field && field === document.activeElement && field.value === "")
            next.current?.focus({ preventScroll: true });
    }, [waiting]);

    return { root, next, onKeyDown: leaveReplyOnEscape };
};

/**
 * The right pane of the jury inbox: one contestant's question with the whole exchange and the
 * reply box, followed by the way onward — so a jury member answers, presses N and is looking at
 * the next question. Mounted per thread (the page keys it by thread id).
 */
export const Conversation = ({
    contestId,
    row,
    base,
    live,
    canReply,
    notMember,
    next,
    waitingCount,
}: {
    contestId: bigint;
    row: QueueRow;
    base: string;
    live: boolean;
    canReply: boolean;
    /** The viewer may answer by role but isn't in the contest, which the backend requires. */
    notMember: boolean;
    next: QueueRow | undefined;
    waitingCount: number;
}) => {
    const { t } = useTranslation();
    const markThread = useSeenStore((state) => state.markThread);
    const { thread, author, waiting } = row;
    const seenAt = thread.last_message_at?.getTime() ?? 0;
    const flow = useReplyFlow(waiting);

    // the contestant-facing arena shares this store, so its unread badge agrees with the inbox
    useEffect(() => {
        markThread(thread.id.toString(), Math.max(seenAt, 1));
    }, [thread.id, seenAt, markThread]);

    return (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape leaves the reply box
        <div
            ref={flow.root}
            onKeyDown={flow.onKeyDown}
            className="flex w-full max-w-4xl flex-col gap-3"
        >
            <Link
                to={base}
                className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1.5 text-sm lg:hidden"
            >
                <ArrowLeft className="size-4" />
                {t("management.questions.back")}
            </Link>
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
                <div className="flex min-w-0 flex-col">
                    <span className="eyebrow">{t("management.questions.askedBy")}</span>
                    <h2 className="truncate text-lg leading-tight font-semibold tracking-tight">
                        {author}
                    </h2>
                </div>
                <div className="flex items-center gap-3">
                    <time
                        dateTime={askedAt(thread).toISOString()}
                        className="text-muted-foreground font-mono text-xs tabular-nums"
                    >
                        {formatDateTime(askedAt(thread))}
                    </time>
                    <Status row={row} live={live} />
                </div>
            </header>
            <ThreadChat
                key={thread.id.toString()}
                contestId={contestId}
                thread={thread}
                perspective="staff"
                canReply={canReply}
            />
            {notMember && (
                <p className="text-muted-foreground flex items-start gap-2 px-1 text-sm">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    <span>
                        {t("management.questions.notMember")}{" "}
                        <Link
                            to={`/management/${contestId}/participants`}
                            className="text-primary hover:underline"
                        >
                            {t("management.questions.openParticipants")}
                        </Link>
                    </span>
                </p>
            )}
            <NextUp
                row={row}
                next={next}
                waitingCount={waitingCount}
                base={base}
                link={flow.next}
            />
        </div>
    );
};
