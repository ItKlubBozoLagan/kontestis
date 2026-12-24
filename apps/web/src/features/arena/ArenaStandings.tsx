import { useQuery } from "@tanstack/react-query";
import { EyeOff, Hourglass, LocateFixed, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { type Arena, useArena } from "@/features/arena/context";
import { rankMembers, standingsMaxWidth } from "@/features/arena/standings";
import { StandingsTable } from "@/features/arena/StandingsTable";
import { matchesSearch } from "@/features/organisations/model";
import { usePageTitle } from "@/hooks/usePageTitle";
import { scrollBehavior } from "@/lib/motion";

/** Whether the leaderboard may be shown to this viewer (mirrors the backend rule). */
const leaderboardVisibility = ({ contest, phase, access }: Arena) => {
    if (phase === "upcoming") return access.canViewPrivate ? "visible" : "not-started";

    return phase === "finished" || access.canViewPrivate || contest.show_leaderboard_during_contest
        ? "visible"
        : "hidden";
};

/** The ranked leaderboard as this viewer may see it. */
const useStandings = (arena: Arena, showAll: boolean) => {
    const { contest, phase, access } = arena;
    const visibility = leaderboardVisibility(arena);
    const { data: members, isPending } = useQuery({
        ...contestQueries.leaderboard(contest.id, showAll && access.canViewPrivate),
        enabled: visibility === "visible",
        refetchInterval: phase === "running" ? 20_000 : false,
    });
    const rows = useMemo(() => rankMembers(members ?? []), [members]);

    return { visibility, rows, isPending };
};

/**
 * The contest's results table on a page of its own. It refreshes by itself while the contest
 * runs; the title, the jump to the viewer's own row and the search stay above the table, which
 * scrolls inside its panel (edge to edge on small screens).
 */
export const ArenaStandings = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const arena = useArena();
    const { contest, phase, problems, access } = arena;
    const [showAll, setShowAll] = useState(false);
    const [search, setSearch] = useState("");
    const myRow = useRef<HTMLTableRowElement>(null);
    const { visibility, rows, isPending } = useStandings(arena, showAll);

    usePageTitle(`${t("arena.tabs.standings")} · ${contest.name}`);

    if (visibility === "not-started")
        return <EmptyState icon={Hourglass} title={t("contests.leaderboard.notStarted")} />;

    if (visibility === "hidden")
        return <EmptyState icon={EyeOff} title={t("contests.leaderboard.disabled")} />;

    const shown = rows.filter((row) => matchesSearch(row.full_name, search));
    const me = rows.find((row) => row.user_id === user.id);

    const goToMyRow = () => {
        // a search may have filtered the row out; it has to be drawn before it can be scrolled to
        if (!myRow.current) flushSync(() => setSearch(""));

        myRow.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
    };

    return (
        <div
            className="mx-auto flex min-h-0 w-full flex-1 flex-col lg:px-6 lg:pb-5"
            style={{ maxWidth: `calc(${standingsMaxWidth(problems.length)}px + 3rem)` }}
        >
            <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 lg:px-0">
                <h1 className="text-base font-semibold">
                    {t(
                        phase === "finished"
                            ? "contests.leaderboard.finished"
                            : "contests.leaderboard.running"
                    )}
                </h1>
                <span className="text-muted-foreground text-sm">
                    {t("arena.standings.contestants", { count: rows.length })}
                </span>
                {me && (
                    <button
                        type="button"
                        onClick={goToMyRow}
                        className="border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 focus-visible:ring-ring flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none focus-visible:ring-2"
                    >
                        <LocateFixed className="size-3.5" />
                        {t("arena.standings.myPlace", { place: me.place, total: rows.length })}
                    </button>
                )}
                <div className="ml-auto flex items-center gap-4">
                    {access.canViewPrivate && (
                        <Label className="text-muted-foreground flex items-center gap-2 font-normal">
                            <Switch checked={showAll} onCheckedChange={setShowAll} />
                            {t("contests.leaderboard.showAll")}
                        </Label>
                    )}
                    <div className="relative">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("common.search")}
                            aria-label={t("common.search")}
                            className="h-8 w-44 pl-8"
                        />
                    </div>
                </div>
            </div>

            {isPending && (
                <div className="flex flex-col gap-2 px-4 lg:px-0">
                    {Array.from({ length: 8 }, (_, index) => (
                        <Skeleton key={index} className="h-9 w-full" />
                    ))}
                </div>
            )}
            {!isPending && shown.length === 0 && (
                <EmptyState
                    title={
                        rows.length > 0 ? t("common.noResults") : t("contests.leaderboard.empty")
                    }
                    action={
                        rows.length > 0 ? (
                            <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                                {t("arena.standings.clearSearch")}
                            </Button>
                        ) : undefined
                    }
                />
            )}
            {!isPending && shown.length > 0 && (
                <StandingsTable
                    problems={problems}
                    rows={shown}
                    everyone={rows}
                    showRanks={contest.show_ranks_on_leaderboard}
                    problemHref={(problem) => `/problem/${problem.id}`}
                    mine={user.id}
                    myRow={myRow}
                    className="panel min-h-0 max-lg:flex-1 max-lg:rounded-none max-lg:border-x-0 max-lg:border-b-0"
                />
            )}
        </div>
    );
};
