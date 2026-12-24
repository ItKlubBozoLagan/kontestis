import type { ContestChatMessageWithAuthor, ContestQuestion } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { contestQueries, useSendThreadMessage } from "@/api/contests";
import { Spinner } from "@/components/common/Spinner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { modKey } from "@/hooks/useHotkeys";
import { formatDateTime } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

type Props = {
    contestId: bigint;
    thread: ContestQuestion;
    /**
     * "participant": the viewer asked this question, so the asker's messages are "You".
     * "staff": the asker is shown by name.
     */
    perspective: "participant" | "staff";
    /** Name of the asker, where the page already knows it. */
    asker?: string;
    /** State of the thread, shown next to the asker. */
    status?: ReactNode;
    canReply: boolean;
};

/** Creating a question also stores it as the first message; the stream shows it only once. */
const withoutQuestion = (messages: ContestChatMessageWithAuthor[], thread: ContestQuestion) => {
    const [first] = messages;
    const isQuestion =
        first?.author_member_id === thread.contest_member_id && first.content === thread.question;

    return isQuestion ? messages.slice(1) : messages;
};

/** How far past the visible area the stream may go on and still count as read to the end. */
const NEAR_END = 96;

/** Lower edge of what the reader sees: the closest scrolling pane, or the window. */
const visibleBottom = (element: HTMLElement) => {
    for (let node = element.parentElement; node; node = node.parentElement)
        if (
            /auto|scroll/.test(getComputedStyle(node).overflowY) &&
            node.scrollHeight > node.clientHeight
        )
            return Math.min(node.getBoundingClientRect().bottom, window.innerHeight);

    return window.innerHeight;
};

/**
 * Whether the newest row should be brought into view, given how many rows were there before
 * (`undefined` when the thread has just been opened).
 */
const shouldFollow = (
    rows: HTMLElement[],
    newest: HTMLElement,
    previous: number | undefined,
    replying: boolean
) => {
    const bottom = visibleBottom(newest);

    if (previous === undefined) return replying || newest.getBoundingClientRect().bottom > bottom;

    // the first new row starts where the stream used to end
    const added = rows[previous] ?? newest;

    return added.getBoundingClientRect().top <= bottom + NEAR_END;
};

/**
 * Opens a long thread at its newest message and follows new ones, but only for a reader who is
 * at the end of the stream: whoever scrolled up to reread something is left where they are.
 */
const useFollowNewest = (count: number | undefined) => {
    const list = useRef<HTMLOListElement>(null);
    const form = useRef<HTMLFormElement>(null);
    const shown = useRef<number | undefined>(undefined);

    useEffect(() => {
        if (count === undefined) return;

        // a frame later, because a page may give its panes their height in a layout effect
        const frame = requestAnimationFrame(() => {
            const previous = shown.current;
            const rows = [...(list.current?.children ?? [])] as HTMLElement[];
            const newest = rows.at(-1);

            shown.current = count;

            if (!newest || count === previous) return;

            const replying = !!form.current?.contains(document.activeElement);

            if (!shouldFollow(rows, newest, previous, replying)) return;

            // both when they fit; otherwise the message wins over the reply form
            form.current?.scrollIntoView({ block: "nearest" });
            newest.scrollIntoView({ block: "nearest" });
        });

        return () => cancelAnimationFrame(frame);
    }, [count]);

    return { list, form };
};

/** Who and when, on one line; the time drops below the name when there is no room. */
const Byline = ({ at, children }: { at: Date; children: ReactNode }) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="flex max-w-full min-w-0 items-center gap-2 text-sm">{children}</span>
        <time
            dateTime={at.toISOString()}
            className="text-muted-foreground font-mono text-xs whitespace-nowrap tabular-nums"
        >
            {formatDateTime(at)}
        </time>
    </div>
);

/**
 * One contest question as a message stream: the question first, then every message as a
 * full-width row, then the reply form. Messages are polled every few seconds.
 */
export const ThreadMessages = ({
    contestId,
    thread,
    perspective,
    asker,
    status,
    canReply,
}: Props) => {
    const { t } = useTranslation();
    const { data, errorUpdateCount } = useQuery(
        contestQueries.threadMessages(contestId, thread.id)
    );
    // The error itself is cleared whenever the next poll starts, the count of errors is not.
    const failed = !data && errorUpdateCount > 0;
    const loading = !data && !failed;
    const messages = data && withoutQuestion(data, thread);
    const send = useSendThreadMessage(contestId, thread.id);
    const [draft, setDraft] = useState("");
    const field = useId();
    const follow = useFollowNewest(messages?.length);

    const isAsker = (message: ContestChatMessageWithAuthor) =>
        message.author_member_id === thread.contest_member_id;
    // staff may know the name only from the messages, so there is none until they are here
    const askerName =
        perspective === "participant"
            ? t("thread.you")
            : asker ?? (data && (data.find(isAsker)?.author_name ?? t("thread.unknown")));

    const submit = () => {
        const content = draft.trim();

        if (!content || send.isPending) return;

        // Cleared right away, not on success: a second Ctrl+Enter must find nothing to send, and
        // the jury page reads an empty box as "our reply went out" once the thread is answered.
        setDraft("");
        send.mutate(content, { onError: () => setDraft((current) => current || content) });
    };

    return (
        <div className="flex w-full flex-col gap-5">
            <section className="panel overflow-hidden">
                <header className="flex flex-col gap-2 px-4 py-4 sm:px-5">
                    <Byline at={snowflakeTime(thread.id)}>
                        {askerName && <span className="truncate font-medium">{askerName}</span>}
                        {!askerName && loading && <Skeleton className="h-4 w-32" />}
                        {status}
                    </Byline>
                    <h2 className="text-base leading-snug font-semibold break-words whitespace-pre-wrap">
                        {thread.question}
                    </h2>
                </header>
                {loading && <Spinner className="mx-auto mb-4" />}
                {failed && (
                    <p role="alert" className="text-bad border-t px-4 py-3.5 text-sm sm:px-5">
                        {t("thread.failed")}
                    </p>
                )}
                {messages?.length === 0 && perspective === "participant" && (
                    <p className="text-muted-foreground border-t px-4 py-3.5 text-sm sm:px-5">
                        {t("thread.empty")}
                    </p>
                )}
                {messages && (
                    <ol ref={follow.list} aria-live="polite">
                        {messages.map((message) => {
                            const fromAsker = isAsker(message);
                            const author = fromAsker ? askerName : message.author_name;

                            return (
                                <li
                                    key={message.id.toString()}
                                    className={cn(
                                        "flex flex-col gap-1.5 border-t px-4 py-3.5 sm:px-5",
                                        !fromAsker && "bg-accent/50"
                                    )}
                                >
                                    <Byline at={message.created_at}>
                                        {author && (
                                            <span className="truncate font-medium">{author}</span>
                                        )}
                                        {!fromAsker && (
                                            <span className="border-primary/40 text-primary shrink-0 rounded border px-1.5 py-px text-xs font-medium">
                                                {t("thread.jury")}
                                            </span>
                                        )}
                                    </Byline>
                                    <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                                        {message.content}
                                    </p>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </section>
            {canReply && (
                <form
                    ref={follow.form}
                    // leaves room for the line pages put under the form ("next waiting")
                    className="flex scroll-mb-14 flex-col gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        submit();
                    }}
                >
                    <Label htmlFor={field}>
                        {t(perspective === "staff" ? "thread.answer" : "thread.message")}
                    </Label>
                    <Textarea
                        id={field}
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                                event.preventDefault();
                                submit();
                            }
                        }}
                        className="bg-card max-h-80 min-h-24 resize-y"
                    />
                    <Button
                        type="submit"
                        className="self-end"
                        disabled={send.isPending || !draft.trim()}
                    >
                        {t("thread.send")}
                        <kbd className="kbd border-primary-foreground/30 text-primary-foreground hidden bg-transparent sm:inline-flex">
                            {modKey()} ↵
                        </kbd>
                    </Button>
                </form>
            )}
        </div>
    );
};
