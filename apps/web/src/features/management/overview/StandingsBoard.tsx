import type { Contest } from "@kontestis/models";
import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";

import type { VisibleProblem } from "@/api/problems";
import { Input } from "@/components/ui/input";
import type { StandingRow } from "@/features/arena/standings";
import { StandingsTable } from "@/features/arena/StandingsTable";
import { STANDINGS_ANCHOR } from "@/features/management/overview/Leaders";
import { matchesSearch } from "@/features/organisations/model";

/**
 * The whole field in the same results table the contestants see, from the jury's side: staff are
 * left out and the columns open the problem in the studio. It sits at the bottom of the overview,
 * where the "everyone" link of the leaders panel lands.
 */
export const StandingsBoard = ({
    contest,
    problems,
    rows,
    final = false,
}: {
    contest: Contest;
    problems: VisibleProblem[];
    rows: StandingRow[];
    final?: boolean;
}) => {
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const needle = useDeferredValue(search);
    const shown = rows.filter((row) => matchesSearch(row.full_name, needle));

    return (
        <section id={STANDINGS_ANCHOR} className="panel scroll-mt-4 overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
                <h2 className="eyebrow">
                    {t(final ? "contests.leaderboard.finished" : "contests.leaderboard.title")}
                    <span className="ml-1.5 opacity-70">{rows.length}</span>
                </h2>
                {rows.length > 0 && (
                    <div className="relative w-full sm:w-56">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("management.overview.findContestant")}
                            aria-label={t("management.overview.findContestant")}
                            className="h-8 pl-8"
                        />
                    </div>
                )}
            </header>
            {shown.length === 0 ? (
                <p className="text-muted-foreground border-t px-4 py-10 text-center text-sm">
                    {rows.length > 0 ? t("common.noResults") : t("management.overview.noStandings")}
                </p>
            ) : (
                <StandingsTable
                    problems={problems}
                    rows={shown}
                    everyone={rows}
                    showRanks={contest.show_ranks_on_leaderboard}
                    problemHref={(problem) => `/management/${contest.id}/problems/${problem.id}`}
                    className="border-t"
                />
            )}
        </section>
    );
};
