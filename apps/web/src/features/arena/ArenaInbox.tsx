import type { ContestAnnouncement, ContestQuestion } from "@kontestis/models";
import { formatDistanceToNowStrict } from "date-fns";
import {
    ArrowLeft,
    CheckCircle2,
    ChevronRight,
    Clock3,
    Megaphone,
    MessageCircleQuestion,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { useCreateQuestion } from "@/api/contests";
import { ThreadMessages } from "@/components/contest/ThreadMessages";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useArena } from "@/features/arena/context";
import { awaitsAnswer, useInbox } from "@/features/arena/useInbox";
import { useDateLocale } from "@/hooks/useDateLocale";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDateTime } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";
import { useSeenStore } from "@/stores/seen";

const emptyNote =
    "text-muted-foreground rounded-lg border border-dashed px-3 py-4 text-center text-sm";

/** "5 minutes ago", with the exact time on hover. */
const Ago = ({ at }: { at: Date }) => {
    const locale = useDateLocale();

    return (
        <time
            dateTime={at.toISOString()}
            title={formatDateTime(at)}
            className="text-muted-foreground text-xs"
        >
            {formatDistanceToNowStrict(at, { addSuffix: true, locale })}
        </time>
    );
};

const Announcements = ({
    announcements,
    fresh,
}: {
    announcements: ContestAnnouncement[];
    /** Ids that were unread when the inbox was opened; highlighted for this visit. */
    fresh: Set<string>;
}) => {
    const { t } = useTranslation();

    return (
        <section className="flex flex-col gap-2.5">
            <h2 className="eyebrow flex items-center gap-1.5">
                <Megaphone className="size-3.5" />
                {t("contests.announcements.title")}
                {announcements.length > 0 && (
                    <span className="opacity-70">{announcements.length}</span>
                )}
            </h2>
            {announcements.length === 0 ? (
                <p className={emptyNote}>{t("contests.announcements.empty")}</p>
            ) : (
                <ol className="panel divide-y overflow-hidden" aria-live="polite">
                    {announcements.map((announcement) => {
                        const isNew = fresh.has(announcement.id.toString());

                        return (
                            <li
                                key={announcement.id.toString()}
                                className={cn(
                                    "flex flex-col gap-1 px-4 py-3",
                                    isNew && "shadow-[inset_3px_0_0_0_var(--partial)]"
                                )}
                            >
                                <p className="text-sm break-words whitespace-pre-line">
                                    {announcement.message}
                                </p>
                                <span className="flex items-center gap-2 text-xs">
                                    {isNew && (
                                        <span className="text-partial font-medium">
                                            {t("arena.inbox.new")}
                                        </span>
                                    )}
                                    <Ago at={snowflakeTime(announcement.id)} />
                                </span>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
};

const QuestionForm = ({ contestId, base }: { contestId: bigint; base: string }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const create = useCreateQuestion(contestId);
    const [question, setQuestion] = useState("");
    const field = useId();

    const ask = () => {
        const text = question.trim();

        if (!text || create.isPending) return;

        // cleared right away, so that a second Ctrl+Enter finds nothing to send
        setQuestion("");
        create.mutate(text, {
            onSuccess: (created) => navigate(`${base}/thread/${created.id}`),
            onError: () => setQuestion((current) => current || text),
        });
    };

    return (
        <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
                event.preventDefault();
                ask();
            }}
        >
            <Label htmlFor={field}>{t("contests.questions.ask")}</Label>
            <Textarea
                id={field}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="bg-card max-h-80 min-h-20 resize-y"
                onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        ask();
                    }
                }}
            />
            <Button
                type="submit"
                size="sm"
                className="self-end"
                disabled={create.isPending || !question.trim()}
            >
                {t("contests.questions.send")}
            </Button>
        </form>
    );
};

const ThreadLink = ({
    thread,
    base,
    active,
    unread,
}: {
    thread: ContestQuestion;
    base: string;
    active: boolean;
    unread: boolean;
}) => {
    const { t } = useTranslation();
    const waiting = awaitsAnswer(thread);
    const StatusIcon = waiting ? Clock3 : CheckCircle2;

    return (
        <Link
            to={`${base}/thread/${thread.id}`}
            aria-current={active ? "page" : undefined}
            className={cn(
                "hover:bg-muted/50 focus-visible:ring-ring flex items-center gap-2 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset",
                active && "bg-accent/60 hover:bg-accent/60 shadow-[inset_3px_0_0_0_var(--primary)]"
            )}
        >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={cn("line-clamp-2 text-sm break-words", unread && "font-semibold")}>
                    {thread.question}
                </span>
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
                    <span
                        className={cn(
                            "flex items-center gap-1",
                            waiting ? "text-partial" : "text-ok"
                        )}
                    >
                        <StatusIcon className="size-3.5" />
                        {t(waiting ? "contests.questions.waiting" : "contests.questions.answered")}
                        {unread && (
                            <span
                                role="img"
                                className="bg-primary ml-1 size-2 rounded-full"
                                aria-label={t("arena.inbox.unread")}
                            />
                        )}
                    </span>
                    <Ago at={thread.last_message_at ?? snowflakeTime(thread.id)} />
                </span>
            </span>
            <ChevronRight className="text-muted-foreground size-4 shrink-0 lg:hidden" />
        </Link>
    );
};

/** Right pane: the open question, or a hint about what to do when nothing is open. */
const ThreadPane = ({
    thread,
    missing,
    base,
    contestId,
    isOwner,
    canAnswer,
}: {
    thread: ContestQuestion | undefined;
    /** A thread id is in the URL but no such thread is visible to the viewer. */
    missing: boolean;
    base: string;
    contestId: bigint;
    isOwner: boolean;
    canAnswer: boolean;
}) => {
    const { t } = useTranslation();

    if (!thread)
        return (
            <div className="text-muted-foreground m-auto flex max-w-xs flex-col items-center gap-2 py-10 text-center">
                <MessageCircleQuestion className="size-8 opacity-50" />
                <p className="text-sm">
                    {t(missing ? "contests.thread.notFound" : "arena.inbox.pick")}
                </p>
                {missing && (
                    <Button variant="outline" size="sm" asChild>
                        <Link to={`${base}/inbox`}>{t("arena.tabs.inbox")}</Link>
                    </Button>
                )}
            </div>
        );

    return (
        <div className="flex w-full max-w-3xl flex-col gap-3">
            <Link
                to={`${base}/inbox`}
                className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1.5 text-sm lg:hidden"
            >
                <ArrowLeft className="size-4" />
                {t("arena.tabs.inbox")}
            </Link>
            <ThreadMessages
                key={thread.id.toString()}
                contestId={contestId}
                thread={thread}
                perspective={isOwner ? "participant" : "staff"}
                canReply={isOwner || canAnswer}
            />
        </div>
    );
};

/**
 * Everything the jury says, in one place: announcements for everyone and the viewer's own
 * question threads (every thread for staff). Two panes — the list stays put while a thread is
 * open, so answering five questions in a row needs no back button.
 */
export const ArenaInbox = () => {
    const { t } = useTranslation();
    const { threadId } = useParams();
    const arena = useArena();
    const { contest, phase, access } = arena;
    const inbox = useInbox(arena);
    const markThread = useSeenStore((state) => state.markThread);
    const base = `/contest/${contest.id}`;

    usePageTitle(`${t("arena.tabs.inbox")} · ${contest.name}`);

    // remember what was new when the inbox was opened, then acknowledge it
    const fresh = useRef<Set<string> | null>(null);

    if (fresh.current === null && inbox.announcements.length > 0)
        fresh.current = new Set(
            phase === "running" ? inbox.unseenAnnouncements.map((it) => it.id.toString()) : []
        );

    const { unseenAnnouncements, markAnnouncementsSeen } = inbox;

    useEffect(() => {
        if (unseenAnnouncements.length > 0) markAnnouncementsSeen();
    }, [unseenAnnouncements.length, markAnnouncementsSeen]);

    const thread = inbox.threads.find((it) => it.id.toString() === threadId);
    const openThreadId = thread?.id.toString();
    const openThreadAt = thread?.last_message_at?.getTime() ?? 0;

    useEffect(() => {
        if (openThreadId) markThread(openThreadId, Math.max(openThreadAt, 1));
    }, [openThreadId, openThreadAt, markThread]);

    const isOwner = !!access.member?.id && access.member.id === thread?.contest_member_id;
    const unreadIds = new Set(inbox.unreadThreads.map((it) => it.id.toString()));
    const showQuestions = access.isRegistered || inbox.canViewQuestions;
    // with no thread to open, a second pane would only say "pick a question" about nothing
    const twoPanes = inbox.threads.length > 0 || !!threadId;

    return (
        <div
            className={cn(
                "min-h-0 flex-1 overflow-y-auto",
                twoPanes &&
                    "lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:overflow-hidden"
            )}
        >
            <h1 className="sr-only">{t("arena.tabs.inbox")}</h1>
            <div
                className={cn(
                    "flex-col gap-7 p-4 lg:p-5",
                    twoPanes ? "lg:flex lg:overflow-y-auto lg:border-r" : "mx-auto max-w-2xl",
                    threadId ? "hidden" : "flex"
                )}
            >
                <Announcements
                    announcements={inbox.announcements}
                    fresh={fresh.current ?? new Set()}
                />
                {showQuestions && (
                    <section className="flex flex-col gap-2.5">
                        <h2 className="eyebrow flex items-center gap-1.5">
                            <MessageCircleQuestion className="size-3.5" />
                            {t("contests.questions.title")}
                            {inbox.threads.length > 0 && (
                                <span className="opacity-70">{inbox.threads.length}</span>
                            )}
                        </h2>
                        {access.isRegistered && phase === "running" && (
                            <QuestionForm contestId={contest.id} base={base} />
                        )}
                        {access.isRegistered && phase !== "running" && (
                            <p className="text-muted-foreground text-xs">
                                {t("contests.questions.onlyRunning")}
                            </p>
                        )}
                        {inbox.threads.length === 0 ? (
                            <p className={emptyNote}>{t("contests.questions.empty")}</p>
                        ) : (
                            <ol className="panel divide-y overflow-hidden">
                                {inbox.threads.map((it) => (
                                    <li key={it.id.toString()}>
                                        <ThreadLink
                                            thread={it}
                                            base={base}
                                            active={it.id.toString() === threadId}
                                            unread={unreadIds.has(it.id.toString())}
                                        />
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                )}
            </div>

            <div
                className={cn(
                    "flex-col p-4 lg:overflow-y-auto lg:p-6",
                    twoPanes && "lg:flex",
                    threadId ? "flex" : "hidden"
                )}
            >
                <ThreadPane
                    thread={thread}
                    missing={!!threadId && !thread}
                    base={base}
                    contestId={contest.id}
                    isOwner={isOwner}
                    canAnswer={inbox.canAnswerQuestions}
                />
            </div>
        </div>
    );
};
