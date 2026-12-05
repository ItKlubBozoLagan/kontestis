import { CheckCircle2, CornerDownRight, Search } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
    formatWait,
    LONG_WAIT,
    type Queue,
    type QueueRow,
} from "@/features/management/questions/queue";
import { hasFollowUp, lastActivity } from "@/features/management/shared/questions";
import { useCoarseNow } from "@/hooks/useNow";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type QueueFilter = "all" | "waiting";

/**
 * How long a contestant has been waiting, counting up on its own; a long wait turns red. Only
 * for a running contest — afterwards an unanswered thread is history, not an alarm.
 */
export const Waited = ({ since, className }: { since: Date; className?: string }) => {
    const waited = useCoarseNow(5000) - since.getTime();

    return (
        <time
            dateTime={since.toISOString()}
            title={formatDateTime(since)}
            className={cn(
                "font-mono text-xs whitespace-nowrap tabular-nums",
                waited > LONG_WAIT ? "text-bad" : "text-partial",
                className
            )}
        >
            {formatWait(waited)}
        </time>
    );
};

/**
 * Clock time for anything said today or on the day of the contest (where the hour is what tells
 * threads apart), the date for the rest.
 */
const formatWhen = (date: Date, contestDay: string) =>
    [formatDate(new Date()), contestDay].includes(formatDate(date))
        ? formatTime(date)
        : formatDate(date);

/** Height of a group's sticky label, which would otherwise cover a row revealed at the top. */
const STICKY = 36;

/**
 * Scrolls the list — and only the list, unlike `scrollIntoView` — far enough that a row is not
 * hidden beyond its upper or lower edge.
 */
const reveal = (row: HTMLElement) => {
    const list = row.closest<HTMLElement>("[data-question-list]");

    if (!list) return;

    const bounds = list.getBoundingClientRect();
    const box = row.getBoundingClientRect();

    if (box.top < bounds.top + STICKY) list.scrollTop -= bounds.top + STICKY - box.top;
    else if (box.bottom > bounds.bottom) list.scrollTop += box.bottom - bounds.bottom;
};

const QuestionRow = ({
    row,
    to,
    active,
    live,
    contestDay,
}: {
    row: QueueRow;
    to: string;
    active: boolean;
    live: boolean;
    contestDay: string;
}) => {
    const { t } = useTranslation();
    const link = useRef<HTMLAnchorElement>(null);
    const { thread, author, waiting } = row;
    const at = lastActivity(thread);

    // stepping with J/K (or a deep link) can open a thread that is scrolled out of the list;
    // a frame later, because the page gives the panes their height in a layout effect
    useEffect(() => {
        if (!active) return;

        const frame = requestAnimationFrame(() => link.current && reveal(link.current));

        return () => cancelAnimationFrame(frame);
    }, [active]);

    return (
        <li>
            <Link
                ref={link}
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                    "hover:bg-muted/50 focus-visible:ring-ring flex flex-col gap-1 px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset",
                    active &&
                        "bg-accent/60 hover:bg-accent/60 shadow-[inset_3px_0_0_0_var(--primary)]"
                )}
            >
                <span className="flex items-baseline justify-between gap-3">
                    <span
                        className={cn(
                            "truncate text-sm",
                            waiting ? "font-semibold" : "text-muted-foreground font-medium"
                        )}
                    >
                        {author}
                    </span>
                    {waiting && live ? (
                        <Waited since={at} />
                    ) : (
                        <time
                            dateTime={at.toISOString()}
                            title={formatDateTime(at)}
                            className="text-muted-foreground flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums"
                        >
                            {!waiting && <CheckCircle2 className="text-ok size-3" />}
                            {formatWhen(at, contestDay)}
                        </time>
                    )}
                </span>
                <span
                    className={cn(
                        "line-clamp-2 text-sm break-words",
                        !waiting && "text-muted-foreground"
                    )}
                >
                    {thread.question}
                </span>
                {hasFollowUp(thread) && (
                    <span
                        className={cn(
                            "flex items-center gap-1 text-xs",
                            live ? "text-partial" : "text-muted-foreground"
                        )}
                    >
                        <CornerDownRight className="size-3" />
                        {t("management.questions.followUp")}
                    </span>
                )}
            </Link>
        </li>
    );
};

const Group = ({
    label,
    count,
    urgent = false,
    children,
}: {
    label: string;
    count: number;
    /** People are waiting right now: the label turns amber and pulses. */
    urgent?: boolean;
    children: ReactNode;
}) => (
    <section>
        <h2
            className={cn(
                "eyebrow bg-card/95 sticky top-0 z-10 flex items-center gap-1.5 border-b px-4 py-2 backdrop-blur",
                urgent && "text-partial"
            )}
        >
            {urgent && <span className="bg-partial animate-breathe size-1.5 rounded-full" />}
            {label}
            <span className="font-mono opacity-70">{count}</span>
        </h2>
        {children}
    </section>
);

const Key = ({ keys, label }: { keys: string[]; label: string }) => (
    <span className="flex items-center gap-1">
        {keys.map((key) => (
            <kbd key={key} className="kbd">
                {key}
            </kbd>
        ))}
        {label}
    </span>
);

/**
 * The left pane of the jury inbox: who is waiting (longest first) and what has been answered,
 * with a filter for "only what needs me" and a search over questions and names.
 */
export const QuestionList = ({
    queue,
    counts,
    base,
    activeId,
    live,
    contestDay,
    filter,
    onFilter,
    search,
    onSearch,
}: {
    /** Already narrowed by the search. */
    queue: Queue;
    /** Totals before searching, for the filter labels. */
    counts: { waiting: number; all: number };
    base: string;
    activeId: string | undefined;
    /** The contest is running, so every unanswered thread is somebody waiting right now. */
    live: boolean;
    /** The day the contest starts, as `formatDate` prints it. */
    contestDay: string;
    filter: QueueFilter;
    onFilter: (filter: QueueFilter) => void;
    search: string;
    onSearch: (search: string) => void;
}) => {
    const { t } = useTranslation();
    const answered = filter === "all" ? queue.answered : [];
    const searching = search.trim() !== "";

    const rows = (list: QueueRow[]) => (
        <ol className="divide-y">
            {list.map((row) => {
                const key = row.thread.id.toString();

                return (
                    <QuestionRow
                        key={key}
                        row={row}
                        to={`${base}/${key}`}
                        active={key === activeId}
                        live={live}
                        contestDay={contestDay}
                    />
                );
            })}
        </ol>
    );

    return (
        <>
            <header className="flex shrink-0 flex-col gap-2 border-b p-3">
                <div className="relative">
                    <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                    <Input
                        value={search}
                        onChange={(event) => onSearch(event.target.value)}
                        placeholder={t("management.questions.search")}
                        aria-label={t("management.questions.search")}
                        className="h-8 pl-8"
                    />
                </div>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={filter}
                    onValueChange={(value) => value && onFilter(value as QueueFilter)}
                    className="w-full"
                >
                    {(["all", "waiting"] as const).map((value) => (
                        <ToggleGroupItem key={value} value={value} className="flex-1 gap-1.5 px-3">
                            {t(
                                value === "waiting" && !live
                                    ? "management.questions.filter.unanswered"
                                    : `management.questions.filter.${value}`
                            )}
                            <span className="font-mono text-xs opacity-70">{counts[value]}</span>
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </header>
            <div data-question-list className="min-h-0 flex-1 lg:overflow-y-auto">
                <Group
                    label={t(
                        live ? "management.questions.waiting" : "management.questions.unanswered"
                    )}
                    count={queue.waiting.length}
                    urgent={live && queue.waiting.length > 0}
                >
                    {queue.waiting.length === 0 ? (
                        <p className="text-muted-foreground flex items-center gap-2 px-4 py-4 text-sm">
                            {!searching && <CheckCircle2 className="text-ok size-4 shrink-0" />}
                            {searching
                                ? t("common.noResults")
                                : t(
                                      live
                                          ? "management.questions.noneWaiting"
                                          : "management.questions.noneUnanswered"
                                  )}
                        </p>
                    ) : (
                        rows(queue.waiting)
                    )}
                </Group>
                {answered.length > 0 && (
                    <Group label={t("management.questions.answered")} count={answered.length}>
                        {rows(answered)}
                    </Group>
                )}
            </div>
            <footer className="text-muted-foreground hidden shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-xs lg:flex">
                <Key keys={["J", "K"]} label={t("management.questions.keys.move")} />
                <Key keys={["N"]} label={t("management.questions.keys.next")} />
                <Key keys={["R"]} label={t("management.questions.keys.reply")} />
                <Key keys={["Esc"]} label={t("management.questions.keys.leave")} />
            </footer>
        </>
    );
};
