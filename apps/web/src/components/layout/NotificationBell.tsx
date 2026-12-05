import type { SiteNotification, SiteNotificationType } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import {
    Bell,
    CheckCircle2,
    ChevronRight,
    Flag,
    Hourglass,
    Megaphone,
    MessageCircleQuestion,
    ShieldAlert,
} from "lucide-react";
import {
    type ComponentType,
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { notificationQueries, useMarkNotificationsRead } from "@/api/notifications";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDateLocale } from "@/hooks/useDateLocale";
import { cn } from "@/lib/utils";

type Kind = { icon: ComponentType<{ className?: string }>; tone: string };

const kinds: Record<SiteNotificationType, Kind> = {
    "contest-start": { icon: Hourglass, tone: "border-partial/30 bg-partial/12 text-partial" },
    "contest-end": { icon: Flag, tone: "border-partial/30 bg-partial/12 text-partial" },
    "new-question": {
        icon: MessageCircleQuestion,
        tone: "border-pending/30 bg-pending/12 text-pending",
    },
    "question-answer": { icon: CheckCircle2, tone: "border-ok/30 bg-ok/12 text-ok" },
    "new-announcement": { icon: Megaphone, tone: "border-partial/30 bg-partial/12 text-partial" },
    alert: { icon: ShieldAlert, tone: "border-bad/30 bg-bad/12 text-bad" },
};

/** Notifications that are about what the jury said lead to the inbox, the rest to the contest. */
const inInbox = new Set<SiteNotificationType>([
    "new-question",
    "question-answer",
    "new-announcement",
]);

type Entry = {
    id: string;
    type: SiteNotificationType;
    /** The alert's message; for everything else the contest it is about. */
    text: string;
    /** How many notifications of this kind were folded into the line. */
    count: number;
    at: Date;
    unread: boolean;
};

type Group = { key: string; official: boolean; title: string; entries: Entry[]; latest: number };

const OFFICIAL = "\u0000official";

/**
 * Official alerts first, then one group per contest (newest activity first) with repeats of the
 * same kind folded into a single line — five new announcements are one row, not five.
 */
const groupNotifications = (
    notifications: SiteNotification[],
    isUnread: (notification: SiteNotification) => boolean
) => {
    const groups = new Map<string, Group>();
    const newestFirst = [...notifications].sort(
        (a, b) => b.created_at.getTime() - a.created_at.getTime()
    );

    for (const notification of newestFirst) {
        const official = notification.type === "alert";
        const key = official ? OFFICIAL : notification.data;
        const group = groups.get(key) ?? {
            key,
            official,
            title: notification.data,
            entries: [],
            latest: notification.created_at.getTime(),
        };
        const same = official
            ? undefined
            : group.entries.find((entry) => entry.type === notification.type);

        groups.set(key, group);

        if (same) {
            same.count++;
            same.unread ||= isUnread(notification);
        } else
            group.entries.push({
                id: notification.id.toString(),
                type: notification.type,
                text: notification.data,
                count: 1,
                at: notification.created_at,
                unread: isUnread(notification),
            });
    }

    return [...groups.values()].sort(
        (a, b) => Number(b.official) - Number(a.official) || b.latest - a.latest
    );
};

/**
 * Notifications only carry the contest's name. When exactly one contest of the selected
 * organisation has that name the notification can link to it; an ambiguous name links nowhere.
 */
const useContestIds = () => {
    const { data: contests } = useQuery(contestQueries.all());

    return useMemo(() => {
        const ids = new Map<string, string | null>();

        for (const contest of contests ?? [])
            ids.set(contest.name, ids.has(contest.name) ? null : contest.id.toString());

        return ids;
    }, [contests]);
};

const EntryRow = ({
    entry,
    contestId,
    onNavigate,
}: {
    entry: Entry;
    contestId?: string | null;
    onNavigate: () => void;
}) => {
    const { t } = useTranslation();
    const locale = useDateLocale();
    const { icon: Icon, tone } = kinds[entry.type];
    const className = cn(
        "flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm",
        entry.unread && "bg-accent/60"
    );

    const body: ReactNode = (
        <>
            <span
                className={cn(
                    "mt-px flex size-6 shrink-0 items-center justify-center rounded-md border",
                    entry.unread ? tone : "bg-muted text-muted-foreground"
                )}
            >
                <Icon className="size-3.5" />
            </span>
            <span
                className={cn(
                    "min-w-0 flex-1 py-0.5 break-words",
                    entry.unread ? "font-medium" : "text-muted-foreground"
                )}
            >
                {entry.type === "alert" ? (
                    <span className="whitespace-pre-line">{entry.text}</span>
                ) : (
                    t(`nav.notifications.events.${entry.type}`)
                )}
                {entry.count > 1 && (
                    <span className="bg-secondary text-foreground ml-1.5 rounded px-1 font-mono text-[10px] font-semibold tabular-nums">
                        ×{entry.count}
                    </span>
                )}
            </span>
            <time
                dateTime={entry.at.toISOString()}
                className="text-muted-foreground shrink-0 py-0.5 text-xs tabular-nums"
            >
                {/* "ago", or "ending soon · 46 minutes" reads as the time that is left */}
                {formatDistanceToNowStrict(entry.at, { locale, addSuffix: true })}
            </time>
            {/* the slot stays when read, so the times of read and unread rows line up */}
            <span
                aria-hidden
                className={cn("mt-2 size-1.5 shrink-0 rounded-full", entry.unread && "bg-primary")}
            />
        </>
    );

    if (!contestId) return <li className={className}>{body}</li>;

    return (
        <li>
            <Link
                to={`/contest/${contestId}${inInbox.has(entry.type) ? "/inbox" : ""}`}
                onClick={onNavigate}
                className={cn(
                    className,
                    "hover:bg-muted focus-visible:ring-ring outline-none focus-visible:ring-2"
                )}
            >
                {body}
            </Link>
        </li>
    );
};

const GroupSection = ({
    group,
    contestId,
    onNavigate,
}: {
    group: Group;
    contestId?: string | null;
    onNavigate: () => void;
}) => {
    const { t } = useTranslation();

    return (
        <section className="flex flex-col gap-0.5">
            <h3 className="flex min-w-0 items-center gap-1 px-2 pt-1 pb-0.5 text-xs font-semibold">
                {group.official && (
                    <span className="text-bad">{t("nav.notifications.official")}</span>
                )}
                {!group.official && contestId && (
                    <Link
                        to={`/contest/${contestId}`}
                        onClick={onNavigate}
                        className="focus-visible:ring-ring flex min-w-0 items-center gap-0.5 rounded outline-none hover:underline focus-visible:ring-2"
                    >
                        <span className="truncate">{group.title}</span>
                        <ChevronRight className="text-muted-foreground size-3.5 shrink-0" />
                    </Link>
                )}
                {!group.official && !contestId && <span className="truncate">{group.title}</span>}
            </h3>
            <ul className="flex flex-col gap-0.5">
                {group.entries.map((entry) => (
                    <EntryRow
                        key={entry.id}
                        entry={entry}
                        contestId={contestId}
                        onNavigate={onNavigate}
                    />
                ))}
            </ul>
        </section>
    );
};

/** ↑ and ↓ walk the list's links like a menu; Tab keeps working as everywhere else. */
const stepFocus = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    const links = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href]")];

    if (links.length === 0) return;

    event.preventDefault();

    const index = links.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    // coming from outside the list, ↓ starts at the top and ↑ at the bottom
    const start = step > 0 ? 0 : links.length - 1;

    links[index === -1 ? start : (index + step + links.length) % links.length].focus();
};

/**
 * What happened while the viewer was not looking: site alerts and, contest by contest, the
 * reminders, answers and announcements of the last two days. Whatever is new when the list is
 * opened stays marked until it is closed, even though it is acknowledged a moment after opening.
 */
export const NotificationBell = () => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [fresh, setFresh] = useState<Set<string>>(() => new Set());
    const { data: notifications = [] } = useQuery(notificationQueries.all());
    const { mutate: markRead } = useMarkNotificationsRead();
    const contestIds = useContestIds();

    const unread = useMemo(() => notifications.filter((it) => !it.seen), [notifications]);
    const { groups, marked } = useMemo(() => {
        const isUnread = (it: SiteNotification) => !it.seen || fresh.has(it.id.toString());

        return {
            groups: groupNotifications(notifications, isUnread),
            marked: notifications.filter(isUnread).length,
        };
    }, [notifications, fresh]);

    // mark as read shortly after the list has been opened (and actually seen)
    useEffect(() => {
        if (!open || unread.length === 0) return;

        const timeout = setTimeout(() => {
            // they stay highlighted for as long as the list is open
            setFresh((previous) => new Set([...previous, ...unread.map((it) => it.id.toString())]));
            markRead(unread.map((it) => it.id));
        }, 1500);

        return () => clearTimeout(timeout);
    }, [open, unread, markRead]);

    const close = () => {
        setOpen(false);
        setFresh(new Set());
    };

    const urgent = unread.some((it) => it.type === "alert");

    return (
        <Popover open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={
                        unread.length > 0
                            ? `${t("nav.notifications.label")} · ${t("nav.notifications.unread", {
                                  count: unread.length,
                              })}`
                            : t("nav.notifications.label")
                    }
                    className="text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-ring data-[state=open]:bg-secondary data-[state=open]:text-foreground relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2"
                >
                    <Bell className="size-[18px]" />
                    {unread.length > 0 && (
                        <span
                            className={cn(
                                "animate-pop absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] leading-none font-bold",
                                urgent
                                    ? "bg-bad text-background"
                                    : "bg-primary text-primary-foreground"
                            )}
                        >
                            {unread.length > 9 ? "9+" : unread.length}
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                onKeyDown={stepFocus}
                className="flex max-h-[min(32rem,calc(100svh-5rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl p-0"
            >
                <header className="flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5">
                    <h2 className="eyebrow">{t("nav.notifications.label")}</h2>
                    {marked > 0 && (
                        <span className="bg-primary/12 text-primary rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                            {t("nav.notifications.unread", { count: marked })}
                        </span>
                    )}
                </header>
                {groups.length === 0 ? (
                    <div className="text-muted-foreground flex flex-col items-center gap-1.5 px-8 py-10 text-center">
                        <CheckCircle2 className="text-ok size-7" />
                        <p className="text-foreground text-sm font-medium">
                            {t("nav.notifications.empty")}
                        </p>
                        <p className="text-xs">{t("nav.notifications.emptyHint")}</p>
                    </div>
                ) : (
                    <div
                        className="flex min-h-0 flex-col gap-3 overflow-y-auto p-2"
                        aria-live="polite"
                    >
                        {groups.map((group) => (
                            <GroupSection
                                key={group.key}
                                group={group}
                                contestId={group.official ? undefined : contestIds.get(group.key)}
                                onNavigate={close}
                            />
                        ))}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
};
