import type { ContestWithPermissions } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { contestQueries } from "@/api/contests";
import { JoinContestDialog } from "@/components/contest/JoinContestDialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ContestRow } from "@/features/contests/ContestRow";
import { useCoarseNow } from "@/hooks/useNow";
import { usePageTitle } from "@/hooks/usePageTitle";
import { contestEnd, contestPhase } from "@/lib/contest";
import { formatMonthYear, monthKey } from "@/lib/format";

type Filter = "all" | "mine" | "official" | "exams";

const matches = (contest: ContestWithPermissions, filter: Filter) => {
    switch (filter) {
        case "mine":
            return contest.registered;
        case "official":
            return contest.official;
        case "exams":
            return contest.exam;
        default:
            return true;
    }
};

/** Sum of the viewer's points per contest id, from their memberships. */
export const useMyPoints = () => {
    const { data: memberships } = useQuery(contestQueries.selfMemberships());

    return useMemo(() => {
        const points = new Map<string, number>();

        for (const membership of memberships ?? []) {
            const scores = Object.values(membership.score ?? {});

            if (scores.length > 0)
                points.set(
                    membership.contest_id.toString(),
                    scores.reduce((sum, score) => sum + score, 0)
                );
        }

        return points;
    }, [memberships]);
};

/**
 * Contests as a season timeline rather than three tables: what is live, what is coming (soonest
 * first) and the past month by month, each row carrying the viewer's own status or result.
 */
export const ContestsPage = () => {
    const { t, i18n } = useTranslation();
    const now = useCoarseNow();
    const { data: contests } = useSuspenseQuery(contestQueries.all());
    const points = useMyPoints();
    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    usePageTitle(t("contests.page.title"));

    const { live, upcoming, months, count } = useMemo(() => {
        const visible = contests.filter(
            (contest) =>
                matches(contest, filter) && (!query || contest.name.toLowerCase().includes(query))
        );
        const live = visible
            .filter((contest) => contestPhase(contest, now) === "running")
            .sort((a, b) => contestEnd(a) - contestEnd(b));
        const upcoming = visible
            .filter((contest) => contestPhase(contest, now) === "upcoming")
            .sort((a, b) => a.start_time.getTime() - b.start_time.getTime());
        const past = visible
            .filter((contest) => contestPhase(contest, now) === "finished")
            .sort((a, b) => b.start_time.getTime() - a.start_time.getTime());
        const months: { key: string; date: Date; contests: ContestWithPermissions[] }[] = [];

        for (const contest of past) {
            const key = monthKey(contest.start_time);

            if (months.at(-1)?.key !== key)
                months.push({ key, date: contest.start_time, contests: [] });

            months.at(-1)!.contests.push(contest);
        }

        return { live, upcoming, months, count: visible.length };
    }, [contests, filter, query, now]);

    return (
        <div className="mx-auto flex w-full max-w-[920px] flex-col gap-7">
            <header className="flex flex-col gap-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-3xl font-semibold tracking-tight">
                            {t("contests.page.title")}
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {t("season.summary", { count: contests.length })}
                        </p>
                    </div>
                    <JoinContestDialog variant="outline" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={filter}
                        onValueChange={(value) => value && setFilter(value as Filter)}
                    >
                        {(["all", "mine", "official", "exams"] as const).map((value) => (
                            <ToggleGroupItem key={value} value={value} className="px-3">
                                {t(`season.filters.${value}`)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <div className="relative ml-auto w-full sm:w-64">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("contests.page.search")}
                            aria-label={t("contests.page.search")}
                            className="bg-card h-8 pl-8"
                        />
                    </div>
                </div>
            </header>

            {count === 0 && (
                <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center">
                    {t("season.empty")}
                </p>
            )}

            {live.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow text-ok flex items-center gap-1.5 px-1">
                        <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                        {t("season.live")}
                    </h2>
                    <div className="panel border-ok/40 divide-y overflow-hidden">
                        {live.map((contest) => (
                            <ContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="running"
                            />
                        ))}
                    </div>
                </section>
            )}

            {upcoming.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{t("season.upcoming")}</h2>
                    <div className="panel divide-y overflow-hidden">
                        {upcoming.map((contest) => (
                            <ContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="upcoming"
                            />
                        ))}
                    </div>
                </section>
            )}

            {months.map((month) => (
                <section key={month.key} className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{formatMonthYear(month.date, i18n.language)}</h2>
                    <div className="panel divide-y overflow-hidden">
                        {month.contests.map((contest) => (
                            <ContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="finished"
                                points={points.get(contest.id.toString())}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
};
