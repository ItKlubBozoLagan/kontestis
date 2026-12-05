import { Megaphone, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { Button } from "@/components/ui/button";
import type { Arena } from "@/features/arena/context";
import { useInbox } from "@/features/arena/useInbox";

/**
 * A new announcement interrupts whatever the contestant is looking at. It stays until they
 * acknowledge it, because missing a correction to a statement can cost the whole contest.
 */
export const AnnouncementBanner = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const { unseenAnnouncements, markAnnouncementsSeen } = useInbox(arena);

    // the inbox itself lists them (and marks them as read)
    if (
        arena.phase !== "running" ||
        unseenAnnouncements.length === 0 ||
        pathname.endsWith("/inbox")
    )
        return null;

    const [latest, ...older] = unseenAnnouncements;

    return (
        <div
            role="status"
            aria-live="polite"
            className="border-partial/40 bg-partial/12 animate-rise flex shrink-0 items-center gap-3 border-b px-4 py-2"
        >
            <Megaphone className="text-partial size-4 shrink-0" />
            <p className="line-clamp-2 min-w-0 flex-1 text-sm break-words">
                <span className="text-partial mr-2 font-semibold">
                    {t("arena.inbox.newAnnouncement")}
                </span>
                {latest.message}
                {older.length > 0 && (
                    <Link
                        to={`/contest/${arena.contest.id}/inbox`}
                        className="text-muted-foreground hover:text-foreground ml-2 text-xs underline underline-offset-2"
                    >
                        {t("arena.inbox.moreNew", { count: older.length })}
                    </Link>
                )}
            </p>
            <Button
                size="sm"
                variant="outline"
                className="h-7 shrink-0"
                onClick={markAnnouncementsSeen}
            >
                <X />
                {t("arena.inbox.gotIt")}
            </Button>
        </div>
    );
};
