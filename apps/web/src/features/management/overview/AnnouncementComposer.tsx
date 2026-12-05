import { ContestMemberPermissions } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceStrict } from "date-fns";
import { ChevronRight, Megaphone, Send } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { contestQueries, useCreateAnnouncement } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useDateLocale } from "@/hooks/useDateLocale";
import { modKey, useHotkeys } from "@/hooks/useHotkeys";
import { useCoarseNow } from "@/hooks/useNow";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

const SHOWN = 2;

const Composer = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();
    const create = useCreateAnnouncement(contestId);
    const [message, setMessage] = useState("");
    const box = useRef<HTMLTextAreaElement>(null);

    // N: a new announcement, from wherever on the overview the organiser is looking
    useHotkeys({
        n: (event) => {
            event.preventDefault();
            box.current?.focus();
        },
    });

    const publish = () => {
        const text = message.trim();

        if (!text || create.isPending) return;

        create.mutate(text, {
            onSuccess: () => {
                setMessage("");
                box.current?.blur();
                toast.success(t("management.overview.control.announce.published"));
            },
        });
    };

    return (
        <form
            className="bg-background focus-within:ring-ring/50 flex flex-col rounded-lg border focus-within:ring-2"
            onSubmit={(event) => {
                event.preventDefault();
                publish();
            }}
        >
            <Textarea
                ref={box}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={t("management.overview.control.announce.placeholder")}
                aria-label={t("management.overview.control.announce.placeholder")}
                className="min-h-16 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
                onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        event.stopPropagation();
                        publish();
                    }

                    if (event.key === "Escape") event.currentTarget.blur();
                }}
            />
            <div className="flex items-center justify-between gap-2 p-1.5 pl-3">
                <span className="text-muted-foreground min-w-0 truncate text-xs">
                    {t("management.overview.control.announce.hint")}
                </span>
                <Button
                    type="submit"
                    size="sm"
                    className="h-7"
                    disabled={create.isPending || !message.trim()}
                    title={`${modKey()} + Enter`}
                >
                    <Send />
                    {t("management.overview.control.announce.publish")}
                </Button>
            </div>
        </form>
    );
};

const RecentAnnouncements = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();
    const locale = useDateLocale();
    const now = useCoarseNow();
    const { data: announcements } = useQuery(contestQueries.announcements(contestId));

    if (!announcements) return null;

    if (announcements.length === 0)
        return (
            <p className="text-muted-foreground text-xs">
                {t("management.overview.control.announce.none")}
            </p>
        );

    const recent = [...announcements]
        .sort((a, b) => (b.id > a.id ? 1 : b.id < a.id ? -1 : 0))
        .slice(0, SHOWN);

    return (
        <ol className="flex flex-col gap-2.5">
            {recent.map((announcement) => {
                const at = snowflakeTime(announcement.id);

                return (
                    <li
                        key={announcement.id.toString()}
                        className="border-partial/60 flex flex-col gap-0.5 border-l-2 pl-3"
                    >
                        <p className="line-clamp-2 text-sm break-words whitespace-pre-line">
                            {announcement.message}
                        </p>
                        <time dateTime={at.toISOString()} className="text-muted-foreground text-xs">
                            {formatDistanceStrict(at, Math.max(now, at.getTime()), {
                                locale,
                                addSuffix: true,
                            })}
                        </time>
                    </li>
                );
            })}
        </ol>
    );
};

/**
 * Says something to every participant at once, from wherever the organiser is looking: the
 * composer is always open (publishing is one shortcut away), with the last couple of
 * announcements underneath as a reminder of what has already been said.
 */
export const AnnouncementComposer = ({
    contestId,
    className,
}: {
    contestId: bigint;
    className?: string;
}) => {
    const { t } = useTranslation();
    const { can } = useContestAccess({ id: contestId });
    const canAnnounce = can(ContestMemberPermissions.CREATE_ANNOUNCEMENT);

    return (
        <section className={cn("panel flex flex-col gap-3 p-4", className)}>
            <header className="flex items-center justify-between gap-2">
                <h2 className="eyebrow flex items-center gap-1.5">
                    <Megaphone className="size-3.5" />
                    {t("management.overview.control.announce.title")}
                    {canAnnounce && (
                        <kbd
                            className="kbd hidden tracking-normal lg:inline-flex"
                            title={t("management.overview.control.announce.key")}
                        >
                            N
                        </kbd>
                    )}
                </h2>
                <Link
                    to={`/management/${contestId}/announcements`}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("management.overview.control.announce.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </header>
            {canAnnounce && <Composer contestId={contestId} />}
            <RecentAnnouncements contestId={contestId} />
        </section>
    );
};
