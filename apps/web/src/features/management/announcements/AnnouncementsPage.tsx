import {
    type Contest,
    type ContestAnnouncement,
    ContestMemberPermissions,
} from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { CopyPlus, Lock, Megaphone, Send, Users, Zap } from "lucide-react";
import { type ComponentType, type ReactNode, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { contestQueries, useCreateAnnouncement } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useDateLocale } from "@/hooks/useDateLocale";
import { modKey } from "@/hooks/useHotkeys";
import { formatClock, useContestPhase } from "@/lib/clock";
import { contestEnd, type ContestPhase } from "@/lib/contest";
import { formatDateTime } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

const Fact = ({
    icon: Icon,
    tone,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    tone?: string;
    children: ReactNode;
}) => (
    <li className="flex items-start gap-2.5 text-sm">
        <Icon className={cn("mt-0.5 size-4 shrink-0", tone ?? "text-muted-foreground")} />
        <span className="min-w-0">{children}</span>
    </li>
);

/**
 * Writing an announcement is a broadcast, not a note: the composer says who receives it, when
 * and that it cannot be taken back, and previews the banner that will interrupt contestants.
 */
const Composer = ({
    contest,
    phase,
    audience,
    draft,
    onDraft,
    field,
}: {
    contest: Contest;
    phase: ContestPhase;
    audience: number | undefined;
    draft: string;
    onDraft: (draft: string) => void;
    field: React.RefObject<HTMLTextAreaElement | null>;
}) => {
    const { t } = useTranslation();
    const create = useCreateAnnouncement(contest.id);
    const message = draft.trim();

    const send = () => {
        if (!message || create.isPending) return;

        create.mutate(message, {
            onSuccess: () => {
                onDraft("");
                toast.success(t("management.announcements.sent"));
            },
        });
    };

    return (
        <form
            className="panel flex flex-col overflow-hidden lg:sticky lg:top-0"
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
        >
            <header className="flex items-center gap-3 px-4 pt-4">
                <span className="bg-partial/12 text-partial flex size-9 shrink-0 items-center justify-center rounded-lg">
                    <Megaphone className="size-4" />
                </span>
                <div className="flex min-w-0 flex-col">
                    <h2 className="text-[15px] leading-tight font-semibold">
                        {t("management.announcements.new")}
                    </h2>
                    <p className="text-muted-foreground text-xs">
                        {t("management.announcements.newHint")}
                    </p>
                </div>
            </header>
            <div className="p-4">
                <Textarea
                    ref={field}
                    value={draft}
                    onChange={(event) => onDraft(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault();
                            event.stopPropagation();
                            send();
                        }
                    }}
                    placeholder={t("management.announcements.placeholder")}
                    aria-label={t("management.announcements.new")}
                    className="min-h-32 resize-y"
                />
            </div>
            {message && (
                <div className="flex flex-col gap-2 px-4 pb-4">
                    <span className="eyebrow">{t("management.announcements.preview")}</span>
                    <div className="border-partial/40 bg-partial/12 flex items-start gap-3 rounded-lg border px-3 py-2">
                        <Megaphone className="text-partial mt-0.5 size-4 shrink-0" />
                        <p className="min-w-0 text-sm break-words whitespace-pre-line">
                            <span className="text-partial mr-2 font-semibold">
                                {t("arena.inbox.newAnnouncement")}
                            </span>
                            {message}
                        </p>
                    </div>
                </div>
            )}
            <div className="bg-muted/40 flex flex-col gap-3 border-t p-4">
                <ul className="flex flex-col gap-2">
                    <Fact icon={Users} tone="text-primary">
                        {t("management.announcements.reach.everyone")}
                        {audience !== undefined && (
                            <span className="bg-primary/12 text-primary ml-2 rounded-full px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                                {audience}
                            </span>
                        )}
                    </Fact>
                    <Fact icon={Zap} tone={phase === "running" ? "text-ok" : undefined}>
                        {t(`management.announcements.reach.${phase}`)}
                    </Fact>
                    <Fact icon={Lock}>{t("management.announcements.reach.permanent")}</Fact>
                </ul>
                <Button type="submit" disabled={create.isPending || !message} className="self-end">
                    <Send />
                    {t("management.announcements.send")}
                    <kbd className="kbd border-primary-foreground/30 text-primary-foreground hidden bg-transparent sm:inline-flex">
                        {modKey()} ↵
                    </kbd>
                </Button>
            </div>
        </form>
    );
};

/** When an announcement went out, in contest terms: before the start, 0:42 in, or after the end. */
const useContestMoment = (contest: Contest) => {
    const { t } = useTranslation();
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);

    return (at: Date) => {
        const time = at.getTime();

        if (time < start) return t("management.announcements.moment.before");

        if (time > end) return t("management.announcements.moment.after");

        return t("management.announcements.moment.during", { time: formatClock(time - start) });
    };
};

const History = ({
    contest,
    announcements,
    onReuse,
}: {
    contest: Contest;
    announcements: ContestAnnouncement[];
    onReuse?: (message: string) => void;
}) => {
    const { t } = useTranslation();
    const locale = useDateLocale();
    const moment = useContestMoment(contest);

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <h2 className="eyebrow flex items-center gap-1.5 px-1">
                {t("management.announcements.history")}
                {announcements.length > 0 && (
                    <span className="font-mono opacity-70">{announcements.length}</span>
                )}
            </h2>
            {announcements.length === 0 ? (
                <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
                    <Megaphone className="size-8 opacity-50" />
                    <p className="text-foreground text-sm font-medium">
                        {t("management.announcements.empty")}
                    </p>
                    <p className="max-w-sm text-sm">{t("management.announcements.emptyHint")}</p>
                </div>
            ) : (
                <ol className="panel divide-y overflow-hidden">
                    {announcements.map((announcement) => {
                        const at = snowflakeTime(announcement.id);

                        return (
                            <li
                                key={announcement.id.toString()}
                                className="group flex flex-col gap-1.5 px-4 py-3"
                            >
                                <p className="text-sm break-words whitespace-pre-line">
                                    {announcement.message}
                                </p>
                                <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                                    <time
                                        dateTime={at.toISOString()}
                                        className="font-mono tabular-nums"
                                    >
                                        {formatDateTime(at)}
                                    </time>
                                    <span aria-hidden>·</span>
                                    <span>{moment(at)}</span>
                                    <span aria-hidden>·</span>
                                    <span>
                                        {formatDistanceToNowStrict(at, {
                                            addSuffix: true,
                                            locale,
                                        })}
                                    </span>
                                    {onReuse && (
                                        <button
                                            type="button"
                                            onClick={() => onReuse(announcement.message)}
                                            className="hover:text-foreground focus-visible:ring-ring ml-auto flex items-center gap-1 rounded outline-none focus-visible:ring-2"
                                        >
                                            <CopyPlus className="size-3.5" />
                                            {t("management.announcements.reuse")}
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
};

/**
 * Announcements are the one channel that reaches every contestant at once. Composing and the
 * history share the screen, so a correction can be worded against what was already said.
 */
export const AnnouncementsPage = () => {
    const contest = useManagedContest();
    const phase = useContestPhase(contest);
    const { can } = useContestAccess(contest);
    const { data: announcements } = useSuspenseQuery(contestQueries.announcements(contest.id));
    const { data: members } = useQuery(contestQueries.leaderboard(contest.id, true));
    const [draft, setDraft] = useState("");
    const field = useRef<HTMLTextAreaElement>(null);
    const canAnnounce = can(ContestMemberPermissions.CREATE_ANNOUNCEMENT);

    const newestFirst = useMemo(
        () => [...announcements].sort((a, b) => (b.id > a.id ? 1 : b.id < a.id ? -1 : 0)),
        [announcements]
    );

    const reuse = (message: string) => {
        setDraft(message);
        field.current?.focus();
    };

    return (
        <div
            className={cn(
                "mx-auto grid w-full gap-6 lg:items-start",
                canAnnounce
                    ? "max-w-[1120px] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
                    : "max-w-[720px]"
            )}
        >
            {canAnnounce && (
                <Composer
                    contest={contest}
                    phase={phase}
                    audience={members?.length}
                    draft={draft}
                    onDraft={setDraft}
                    field={field}
                />
            )}
            <History
                contest={contest}
                announcements={newestFirst}
                onReuse={canAnnounce ? reuse : undefined}
            />
        </div>
    );
};
