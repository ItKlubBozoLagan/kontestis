import type { ContestAnnouncement, ContestQuestion } from "@kontestis/models";
import { formatDistanceToNowStrict } from "date-fns";
import {
    ArrowLeft,
    CheckCircle2,
    Clock3,
    Megaphone,
    MessageCircleQuestion,
    Send,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { useCreateQuestion } from "@/api/contests";
import { ThreadChat } from "@/components/contest/ThreadChat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useArena } from "@/features/arena/context";
import { awaitsAnswer, useInbox } from "@/features/arena/useInbox";
import { useDateLocale } from "@/hooks/useDateLocale";
import { usePageTitle } from "@/hooks/usePageTitle";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";
import { useSeenStore } from "@/stores/seen";

const emptyNote =
    "text-muted-foreground rounded-lg border border-dashed px-3 py-4 text-center text-sm";

const Announcements = ({
    announcements,
    fresh,
}: {
    announcements: ContestAnnouncement[];
    /** Ids that were unread when the inbox was opened; highlighted for this visit. */
    fresh: Set<string>;
}) => {
    const { t } = useTranslation();
    const locale = useDateLocale();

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
                <ol className="flex flex-col gap-2" aria-live="polite">
                    {announcements.map((announcement) => (
                        <li
                            key={announcement.id.toString()}
                            className={cn(
                                "bg-card rounded-lg border px-3 py-2.5",
                                fresh.has(announcement.id.toString()) &&
                                    "border-partial/50 bg-partial/8"
                            )}
                        >
                            <p className="text-sm break-words whitespace-pre-line">
                                {announcement.message}
                            </p>
                            <time
                                className="text-muted-foreground mt-1 block text-xs"
                                dateTime={snowflakeTime(announcement.id).toISOString()}
                            >
                                {formatDistanceToNowStrict(snowflakeTime(announcement.id), {
                                    addSuffix: true,
                                    locale,
                                })}
                            </time>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};

const QuestionComposer = ({ contestId, base }: { contestId: bigint; base: string }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const create = useCreateQuestion(contestId);
    const [question, setQuestion] = useState("");

    const ask = () => {
        const text = question.trim();

        if (!text) return;

        create.mutate(text, {
            onSuccess: (created) => {
                setQuestion("");
                navigate(`${base}/thread/${created.id}`);
            },
        });
    };

    return (
        <form
            className="bg-card focus-within:ring-ring/50 flex flex-col rounded-lg border focus-within:ring-2"
            onSubmit={(event) => {
                event.preventDefault();
                ask();
            }}
        >
            <Textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder={t("contests.questions.ask")}
                aria-label={t("contests.questions.ask")}
                className="min-h-16 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
                onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        ask();
                    }
                }}
            />
            <div className="flex justify-end p-1.5">
                <Button
                    type="submit"
                    size="sm"
                    className="h-7"
                    disabled={create.isPending || !question.trim()}
                >
                    <Send />
                    {t("contests.questions.send")}
                </Button>
            </div>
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
                "bg-card hover:bg-muted/60 focus-visible:ring-ring flex flex-col gap-1 rounded-lg border px-3 py-2 transition-colors outline-none focus-visible:ring-2",
                active && "border-primary/60 bg-accent/60"
            )}
        >
            <span className={cn("line-clamp-2 text-sm break-words", unread && "font-semibold")}>
                {thread.question}
            </span>
            <span className="flex items-center justify-between gap-3 text-xs">
                <span
                    className={cn("flex items-center gap-1", waiting ? "text-partial" : "text-ok")}
                >
                    <StatusIcon className="size-3.5" />
                    {waiting ? t("contests.questions.waiting") : t("contests.questions.answered")}
                </span>
                {unread && (
                    <span
                        className="bg-primary size-2 rounded-full"
                        aria-label={t("arena.inbox.unread")}
                    />
                )}
            </span>
        </Link>
    );
};

/** Right pane: the open conversation, or a hint about what to do when nothing is open. */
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
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
            <Link
                to={`${base}/inbox`}
                className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1.5 text-sm lg:hidden"
            >
                <ArrowLeft className="size-4" />
                {t("arena.tabs.inbox")}
            </Link>
            <ThreadChat
                key={thread.id.toString()}
                contestId={contestId}
                thread={thread}
                perspective={isOwner || !canAnswer ? "participant" : "staff"}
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
                            <QuestionComposer contestId={contest.id} base={base} />
                        )}
                        {access.isRegistered && phase !== "running" && (
                            <p className="text-muted-foreground text-xs">
                                {t("contests.questions.onlyRunning")}
                            </p>
                        )}
                        {inbox.threads.length === 0 ? (
                            <p className={emptyNote}>{t("contests.questions.empty")}</p>
                        ) : (
                            <ol className="flex flex-col gap-1.5">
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
