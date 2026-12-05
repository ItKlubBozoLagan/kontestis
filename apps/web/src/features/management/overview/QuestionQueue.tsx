import { ContestMemberPermissions, type ContestQuestion } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, MessageCircleQuestion, Send } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { contestQueries, useSendThreadMessage } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { shortAge } from "@/features/management/overview/stats";
import {
    byLatestActivity,
    byLongestWaiting,
    hasFollowUp,
    lastActivity,
    needsReply,
} from "@/features/management/shared/questions";
import { useContestAccess } from "@/hooks/useContestAccess";
import { modKey, useHotkeys } from "@/hooks/useHotkeys";
import { useCoarseNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

const SHOWN_WAITING = 8;
const SHOWN_ANSWERED = 3;
/** Waiting longer than this is no longer "in the queue" but "being ignored". */
const OVERDUE = 5 * 60_000;

const quickReplies = ["yes", "no", "noComment", "readStatement"] as const;

const LatestMessage = ({ contestId, thread }: { contestId: bigint; thread: ContestQuestion }) => {
    const { t } = useTranslation();
    const { data: messages } = useQuery({
        ...contestQueries.threadMessages(contestId, thread.id),
        refetchInterval: 30_000,
    });
    const latest = messages?.at(-1);

    if (!latest || latest.author_member_id !== thread.contest_member_id) return null;

    return (
        <div className="border-partial/60 border-l-2 pl-3 text-sm">
            <span className="text-muted-foreground block text-xs">
                {t("management.overview.control.queue.latest")}
            </span>
            <p className="line-clamp-4 break-words whitespace-pre-line">{latest.content}</p>
        </div>
    );
};

/**
 * The answer box under a waiting question. It is always there, collapsed to one line, so
 * answering is: click, type, send — no opening the thread first. Focusing it reveals the stock
 * jury answers, which fill the box (never send on their own) and can be edited before sending.
 */
const AnswerBox = ({ contestId, threadId }: { contestId: bigint; threadId: bigint }) => {
    const { t } = useTranslation();
    const send = useSendThreadMessage(contestId, threadId);
    const [draft, setDraft] = useState("");
    const [focused, setFocused] = useState(false);
    const box = useRef<HTMLTextAreaElement>(null);
    const open = focused || draft !== "";

    const submit = () => {
        const content = draft.trim();

        if (!content || send.isPending) return;

        send.mutate(content, {
            onSuccess: () => {
                setDraft("");
                // hand the keyboard back to the page: the next key is a shortcut, not more text
                box.current?.blur();
                toast.success(t("management.overview.control.queue.sent"));
            },
        });
    };

    return (
        <form
            className="bg-background focus-within:ring-ring/50 flex flex-col rounded-lg border focus-within:ring-2"
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <Textarea
                ref={box}
                value={draft}
                rows={1}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={t("management.overview.control.queue.replyPlaceholder")}
                aria-label={t("management.overview.control.queue.replyPlaceholder")}
                className={cn(
                    "resize-none border-0 bg-transparent py-1.5 shadow-none transition-[min-height] focus-visible:ring-0 dark:bg-transparent",
                    open ? "min-h-16" : "min-h-8"
                )}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        event.stopPropagation();
                        submit();
                    }

                    if (event.key === "Escape") event.currentTarget.blur();
                }}
            />
            {open && (
                <div className="flex flex-wrap items-center gap-1 p-1.5 pt-0">
                    {quickReplies.map((reply) => (
                        <button
                            key={reply}
                            type="button"
                            // keep the caret in the box: a blur would fold the row away mid-click
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() =>
                                setDraft(t(`management.overview.control.queue.quick.${reply}`))
                            }
                            className="text-muted-foreground hover:bg-muted hover:text-foreground h-6 rounded-md border px-2 text-xs"
                        >
                            {t(`management.overview.control.queue.quick.${reply}`)}
                        </button>
                    ))}
                    <Button
                        type="submit"
                        size="xs"
                        className="ml-auto"
                        disabled={send.isPending || !draft.trim()}
                        title={`${modKey()} + Enter`}
                    >
                        <Send />
                        {t("management.overview.control.queue.send")}
                    </Button>
                </div>
            )}
        </form>
    );
};

const WaitingThread = ({
    contestId,
    thread,
    author,
    canReply,
    now,
}: {
    contestId: bigint;
    thread: ContestQuestion;
    author: string;
    canReply: boolean;
    now: number;
}) => {
    const { t } = useTranslation();
    const since = lastActivity(thread);

    return (
        <li className="animate-rise flex flex-col gap-2 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-semibold">{author}</span>
                <time
                    dateTime={since.toISOString()}
                    className={cn(
                        "shrink-0 font-mono text-xs tabular-nums",
                        now - since.getTime() > OVERDUE ? "text-bad" : "text-partial"
                    )}
                >
                    {t("management.overview.control.queue.waited", {
                        time: shortAge(now - since.getTime()),
                    })}
                </time>
            </div>
            <p className="line-clamp-5 text-sm break-words whitespace-pre-line">
                {thread.question}
            </p>
            {hasFollowUp(thread) && <LatestMessage contestId={contestId} thread={thread} />}
            {canReply && <AnswerBox contestId={contestId} threadId={thread.id} />}
            <Link
                to={`/management/${contestId}/questions/${thread.id}`}
                className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-0.5 text-xs"
            >
                {t("management.overview.control.queue.open")}
                <ChevronRight className="size-3.5" />
            </Link>
        </li>
    );
};

const AnsweredList = ({
    contestId,
    threads,
    nameOf,
}: {
    contestId: bigint;
    threads: ContestQuestion[];
    nameOf: (thread: ContestQuestion) => string;
}) => {
    const { t } = useTranslation();

    if (threads.length === 0) return null;

    return (
        <div className="flex flex-col gap-1 border-t px-2 py-2.5">
            <h3 className="eyebrow px-2">{t("management.overview.control.queue.answered")}</h3>
            <ul className="flex flex-col">
                {threads.map((thread) => (
                    <li key={thread.id.toString()}>
                        <Link
                            to={`/management/${contestId}/questions/${thread.id}`}
                            className="text-muted-foreground hover:bg-muted/50 hover:text-foreground flex items-center gap-2 rounded-md px-2 py-1 text-sm"
                        >
                            <CheckCircle2 className="text-ok size-3.5 shrink-0" />
                            <span className="min-w-0 flex-1 truncate">{thread.question}</span>
                            <span className="max-w-28 shrink-0 truncate text-xs">
                                {nameOf(thread)}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
};

/** The viewer may answer by role but isn't in the contest, which the backend requires. */
const NotMember = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();

    return (
        <p className="text-muted-foreground border-t px-4 py-2.5 text-xs">
            {t("management.overview.control.queue.notMember")}{" "}
            <Link
                to={`/management/${contestId}/participants`}
                className="text-primary hover:underline"
            >
                {t("management.overview.control.queue.join")}
            </Link>
        </p>
    );
};

/**
 * The questions the jury owes an answer to, longest waiting first, each answerable in place.
 * It is the one part of the control room that asks for action, so it turns amber the moment
 * something is waiting and red on a question that has waited too long. Recently answered
 * threads stay visible underneath for context.
 */
export const QuestionQueue = ({
    contestId,
    threads,
    className,
}: {
    contestId: bigint;
    threads: ContestQuestion[] | undefined;
    className?: string;
}) => {
    const { t } = useTranslation();
    const { can, isRegistered } = useContestAccess({ id: contestId });
    const { data: members } = useQuery(contestQueries.leaderboard(contestId, true));
    const now = useCoarseNow(10_000);
    const list = useRef<HTMLUListElement>(null);
    const canAnswer = can(ContestMemberPermissions.ANSWER_QUESTIONS);
    // a message needs an author, so the backend only takes answers from members of the contest
    const canReply = canAnswer && isRegistered;

    // R: start answering whoever has waited longest (the first box in the queue)
    useHotkeys({
        r: (event) => {
            const box = list.current?.querySelector("textarea");

            if (!box) return;

            event.preventDefault();
            box.focus();
        },
    });

    const names = new Map(members?.map((member) => [member.id.toString(), member.full_name]));
    // until the member list is in, a name is not "unknown", just not known yet
    const nameOf = (thread: ContestQuestion) =>
        names.get(thread.contest_member_id.toString()) ??
        (members ? t("management.overview.control.queue.unknown") : "…");

    const waiting = (threads ?? []).filter(needsReply).sort(byLongestWaiting);
    const answered = (threads ?? [])
        .filter((thread) => !needsReply(thread))
        .sort(byLatestActivity)
        .slice(0, SHOWN_ANSWERED);
    const hidden = waiting.length - SHOWN_WAITING;

    return (
        <section
            className={cn(
                "panel flex flex-col overflow-hidden",
                waiting.length > 0 && "border-partial/50",
                className
            )}
        >
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
                <h2 className="eyebrow flex items-center gap-1.5">
                    <MessageCircleQuestion className="size-3.5" />
                    {t("management.overview.control.queue.title")}
                    {waiting.length > 0 && (
                        <span className="bg-partial text-background flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold tracking-normal">
                            {waiting.length}
                        </span>
                    )}
                    {waiting.length > 0 && canReply && (
                        <kbd
                            className="kbd hidden tracking-normal lg:inline-flex"
                            title={t("management.overview.control.queue.replyKey")}
                        >
                            R
                        </kbd>
                    )}
                </h2>
                <Link
                    to={`/management/${contestId}/questions`}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("management.overview.control.queue.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </header>
            {!threads ? (
                <div className="flex flex-col gap-2 border-t p-4">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-8 w-full" />
                </div>
            ) : waiting.length === 0 ? (
                <div className="text-muted-foreground flex items-center gap-2.5 border-t px-4 py-4 text-sm">
                    <CheckCircle2 className="text-ok size-5 shrink-0" />
                    <span className="flex flex-col">
                        <span className="text-foreground font-medium">
                            {t("management.overview.control.queue.empty")}
                        </span>
                        <span className="text-xs">
                            {t("management.overview.control.queue.emptyHint")}
                        </span>
                    </span>
                </div>
            ) : (
                <ul ref={list} className="divide-y border-t" aria-live="polite">
                    {waiting.slice(0, SHOWN_WAITING).map((thread) => (
                        <WaitingThread
                            key={thread.id.toString()}
                            contestId={contestId}
                            thread={thread}
                            author={nameOf(thread)}
                            canReply={canReply}
                            now={now}
                        />
                    ))}
                    {hidden > 0 && (
                        <li>
                            <Link
                                to={`/management/${contestId}/questions`}
                                className="text-partial hover:bg-muted/50 flex items-center justify-between px-4 py-2 text-sm font-medium"
                            >
                                {t("management.overview.control.queue.more", { count: hidden })}
                                <ChevronRight className="size-4" />
                            </Link>
                        </li>
                    )}
                </ul>
            )}
            {waiting.length > 0 && canAnswer && !isRegistered && (
                <NotMember contestId={contestId} />
            )}
            <AnsweredList contestId={contestId} threads={answered} nameOf={nameOf} />
        </section>
    );
};
