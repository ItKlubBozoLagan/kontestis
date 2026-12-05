import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/useNow";
import { clockState, formatClock, urgencyText } from "@/lib/clock";
import { contestEnd, contestPhase } from "@/lib/contest";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";

const STARTING_SOON = 60 * 60_000;

/**
 * The contest that needs the viewer's attention right now, shown on every page: a running
 * contest they are registered for, otherwise one that starts within the hour. Hidden while that
 * contest's own arena (which has a bigger clock) is on screen.
 */
export const LivePill = () => {
    const { t } = useTranslation();
    const now = useNow();
    const arenaContestId = useUiStore((state) => state.arenaContestId);
    const { data: contests = [] } = useQuery({
        ...contestQueries.all(),
        refetchInterval: 5 * 60_000,
    });

    const mine = contests.filter((contest) => contest.registered);
    const [running] = mine
        .filter((contest) => contestPhase(contest, now) === "running")
        .sort((a, b) => contestEnd(a) - contestEnd(b));
    const [starting] = mine
        .filter(
            (contest) =>
                contestPhase(contest, now) === "upcoming" &&
                contest.start_time.getTime() - now < STARTING_SOON
        )
        .sort((a, b) => a.start_time.getTime() - b.start_time.getTime());

    const contest = running ?? starting;

    if (!contest || contest.id.toString() === arenaContestId) return null;

    const clock = clockState(contest, now);
    const live = clock.phase === "running";

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Link
                    to={`/contest/${contest.id}`}
                    className={cn(
                        "focus-visible:ring-ring flex h-8 items-center gap-2 rounded-full border pr-3 pl-2.5 text-sm transition-colors outline-none focus-visible:ring-2",
                        live
                            ? "border-ok/40 bg-ok/10 hover:bg-ok/15"
                            : "border-partial/40 bg-partial/10 hover:bg-partial/15"
                    )}
                >
                    <span className="relative flex size-2">
                        {live && (
                            <span className="bg-ok absolute inline-flex size-full animate-ping rounded-full opacity-60" />
                        )}
                        <span
                            className={cn(
                                "relative size-2 rounded-full",
                                live ? "bg-ok" : "bg-partial"
                            )}
                        />
                    </span>
                    <span className="hidden max-w-44 truncate font-medium lg:inline">
                        {contest.name}
                    </span>
                    <span
                        role="timer"
                        className={cn("font-mono tabular-nums", urgencyText[clock.urgency])}
                    >
                        {formatClock(clock.remaining)}
                    </span>
                </Link>
            </TooltipTrigger>
            <TooltipContent>
                {t(live ? "shell.live.running" : "shell.live.starting", { name: contest.name })}
            </TooltipContent>
        </Tooltip>
    );
};
