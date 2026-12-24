import { ContestMemberPermissions } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, MessageCircleQuestion, MessageSquareOff } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { contestQueries } from "@/api/contests";
import { Conversation, REPLY } from "@/features/management/questions/Conversation";
import { QuestionList, type QueueFilter } from "@/features/management/questions/QuestionList";
import { buildQueue, type QueueRow, searchQueue } from "@/features/management/questions/queue";
import { useFillHeight, useMediaQuery, WIDE } from "@/features/management/shared/viewport";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useContestPhase } from "@/lib/clock";
import type { ContestPhase } from "@/lib/contest";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** What the right pane shows when no conversation is open. */
const Placeholder = ({
    missing,
    waiting,
    base,
}: {
    missing: boolean;
    waiting: number;
    base: string;
}) => {
    const { t } = useTranslation();
    const Icon = missing ? MessageSquareOff : waiting > 0 ? MessageCircleQuestion : CheckCircle2;

    return (
        <div className="text-muted-foreground m-auto flex max-w-xs flex-col items-center gap-2 py-10 text-center">
            <Icon className={cn("size-8 opacity-60", !missing && waiting === 0 && "text-ok")} />
            <p className="text-sm">
                {missing
                    ? t("management.questions.notFound")
                    : waiting > 0
                    ? t("management.questions.pick")
                    : t("management.questions.caughtUp")}
            </p>
            {/* on a narrow screen the queue is hidden while a thread is open */}
            {missing && (
                <Link
                    to={base}
                    className="text-primary flex items-center gap-1.5 text-sm hover:underline lg:hidden"
                >
                    <ArrowLeft className="size-4" />
                    {t("management.questions.back")}
                </Link>
            )}
        </div>
    );
};

/** Nobody has asked anything: one calm message instead of two empty panes. */
const NoQuestions = ({ phase }: { phase: ContestPhase }) => {
    const { t } = useTranslation();

    return (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-16 text-center">
            <MessageCircleQuestion className="size-8 opacity-50" />
            <p className="text-foreground text-sm font-medium">{t("management.questions.empty")}</p>
            <p className="max-w-sm text-sm">{t(`management.questions.emptyHint.${phase}`)}</p>
        </div>
    );
};

/**
 * The jury's inbox. Two panes: the queue stays on the left (whoever has waited longest on top)
 * while the conversation is answered on the right, so working through a burst of questions
 * needs no navigation — answer, press N, answer. `/questions/:threadId` opens that thread.
 */
export const QuestionsPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { threadId } = useParams<{ threadId: string }>();
    const contest = useManagedContest();
    const phase = useContestPhase(contest);
    const live = phase === "running";
    const access = useContestAccess(contest);
    const wide = useMediaQuery(WIDE);
    const pane = useRef<HTMLDivElement>(null);
    const { data: threads } = useSuspenseQuery({
        ...contestQueries.questions(contest.id),
        refetchInterval: live ? 10_000 : 60_000,
    });
    const { data: members } = useQuery(contestQueries.leaderboard(contest.id, true));
    const frame = useFillHeight<HTMLDivElement>(wide && threads.length > 0);
    const [filter, setFilter] = useState<QueueFilter>("all");
    const [search, setSearch] = useState("");
    const needle = useDeferredValue(search).trim().toLowerCase();
    const base = `/management/${contest.id}/questions`;

    const queue = useMemo(
        () => buildQueue(threads, members, t("management.questions.unknownMember")),
        [threads, members, t]
    );
    const shown = useMemo(() => searchQueue(queue, needle), [queue, needle]);

    const selected = [...queue.waiting, ...queue.answered].find(
        (row) => row.thread.id.toString() === threadId
    );
    const next = queue.waiting.find((row) => row !== selected);
    const longestWaiting = queue.waiting[0]?.thread.id.toString();

    // an empty right pane is wasted on a wide screen: open whoever has waited longest
    useEffect(() => {
        if (wide && !threadId && longestWaiting)
            void navigate(`${base}/${longestWaiting}`, { replace: true });
    }, [wide, threadId, longestWaiting, base, navigate]);

    /** `reply` puts the cursor in the reply box: the thread is opened in order to answer it. */
    const open = (row: QueueRow | undefined, reply = false) =>
        row && void navigate(`${base}/${row.thread.id}`, { state: reply ? REPLY : undefined });

    const step = (delta: number) => {
        const order = [...shown.waiting, ...(filter === "all" ? shown.answered : [])];
        const index = order.findIndex((row) => row.thread.id.toString() === threadId);

        open(order[index === -1 ? 0 : Math.max(0, Math.min(order.length - 1, index + delta))]);
    };

    const canAnswer = access.can(ContestMemberPermissions.ANSWER_QUESTIONS);
    const canReply = canAnswer && access.isRegistered;

    useHotkeys({
        j: () => step(1),
        k: () => step(-1),
        n: (event) => {
            // otherwise the key itself would be typed into the reply box that gets the focus
            event.preventDefault();
            open(next, canReply);
        },
        r: (event) => {
            event.preventDefault();
            pane.current?.querySelector("textarea")?.focus();
        },
    });

    if (threads.length === 0 && !threadId) return <NoQuestions phase={phase} />;

    return (
        <div
            ref={frame.ref}
            style={{ height: frame.height }}
            className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]"
        >
            <div
                className={cn(
                    "panel min-h-0 flex-col overflow-hidden lg:flex",
                    threadId ? "hidden" : "flex"
                )}
            >
                <QuestionList
                    queue={shown}
                    counts={{
                        waiting: queue.waiting.length,
                        all: queue.waiting.length + queue.answered.length,
                    }}
                    base={base}
                    activeId={threadId}
                    live={live}
                    contestDay={formatDate(contest.start_time)}
                    filter={filter}
                    onFilter={setFilter}
                    search={search}
                    onSearch={setSearch}
                />
            </div>
            <div
                ref={pane}
                className={cn(
                    // the outset keeps focus rings of the reply form inside the clipped pane
                    "min-h-0 flex-col lg:-m-1 lg:flex lg:overflow-y-auto lg:p-1",
                    threadId ? "flex" : "hidden"
                )}
            >
                {selected ? (
                    <Conversation
                        key={selected.thread.id.toString()}
                        contestId={contest.id}
                        row={selected}
                        base={base}
                        live={live}
                        canReply={canReply}
                        notMember={canAnswer && !access.isRegistered}
                        next={next}
                        waitingCount={queue.waiting.length}
                    />
                ) : (
                    <Placeholder missing={!!threadId} waiting={queue.waiting.length} base={base} />
                )}
            </div>
        </div>
    );
};
