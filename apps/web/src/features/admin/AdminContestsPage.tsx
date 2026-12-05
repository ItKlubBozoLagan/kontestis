import type { AdminContestListItem } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRight, GraduationCap, Lock, Trophy } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { contestQueries } from "@/api/contests";
import { DataTable } from "@/components/common/DataTable";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Figures, formatCount, manageHref, Mono, SearchField } from "@/features/admin/parts";
import { useCoarseNow, useNow } from "@/hooks/useNow";
import { clockState, formatClock } from "@/lib/clock";
import { compareContests, type ContestPhase, contestPhase } from "@/lib/contest";
import { formatDateTime, formatDuration, formatSeconds } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "all" | ContestPhase;

const FILTERS: Filter[] = ["all", "running", "upcoming", "finished"];

const phaseDot: Record<ContestPhase, string> = {
    running: "bg-ok animate-breathe",
    upcoming: "bg-partial",
    finished: "bg-muted-foreground/40",
};

/** Ticking "ends in 1:02:03" / "starts in 2d 4h", isolated so the table does not re-render. */
const Countdown = ({ contest }: { contest: AdminContestListItem }) => {
    const { t } = useTranslation();
    const clock = clockState(contest, useNow());

    if (clock.phase === "finished") return null;

    return (
        <span className={clock.phase === "running" ? "text-ok" : "text-partial"}>
            {clock.phase === "running"
                ? t("phases.endsIn", { time: formatClock(clock.remaining) })
                : t("phases.startsIn", {
                      time:
                          clock.remaining > 86_400_000
                              ? formatDuration(clock.remaining)
                              : formatClock(clock.remaining),
                  })}
        </span>
    );
};

const Name = ({ contest, phase }: { contest: AdminContestListItem; phase: ContestPhase }) => {
    const { t } = useTranslation();

    return (
        <div className="flex min-w-0 items-center gap-3">
            <span
                role="img"
                aria-label={t(`phases.${phase}`)}
                className={cn("size-2 shrink-0 rounded-full", phaseDot[phase])}
            />
            <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2">
                    <span className="max-w-[46vw] truncate font-medium sm:max-w-72">
                        {contest.name}
                    </span>
                    {contest.official && (
                        <Trophy
                            className="text-gold size-3.5 shrink-0"
                            aria-label={t("admin.contests.flags.official")}
                        />
                    )}
                    {contest.exam && (
                        <GraduationCap
                            className="text-muted-foreground size-4 shrink-0"
                            aria-label={t("admin.contests.flags.exam")}
                        />
                    )}
                    {!contest.public && (
                        <Lock
                            className="text-muted-foreground size-3.5 shrink-0"
                            aria-label={t("admin.contests.flags.private")}
                        />
                    )}
                </span>
                {/* the organisation column is hidden on narrow screens: say it here instead */}
                <span className="text-muted-foreground max-w-[46vw] truncate text-xs lg:hidden">
                    {contest.organisation_name}
                </span>
            </div>
        </div>
    );
};

/**
 * Every contest of every organisation, live ones first. The site-wide counterpart of an
 * organiser's contest list: filter by phase, find one by its name or organisation, and step
 * straight into its workspace.
 */
export const AdminContestsPage = () => {
    const { t } = useTranslation();
    const now = useCoarseNow();
    const { data } = useSuspenseQuery(contestQueries.adminAll());
    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    const { contests, counts } = useMemo(() => {
        const counts: Record<Filter, number> = {
            all: data.length,
            running: 0,
            upcoming: 0,
            finished: 0,
        };

        for (const contest of data) counts[contestPhase(contest, now)]++;

        return { contests: [...data].sort((a, b) => compareContests(a, b, now)), counts };
    }, [data, now]);

    const visible = useMemo(
        () =>
            contests.filter(
                (contest) =>
                    (filter === "all" || contestPhase(contest, now) === filter) &&
                    (!query ||
                        contest.name.toLowerCase().includes(query) ||
                        contest.organisation_name.toLowerCase().includes(query))
            ),
        [contests, filter, query, now]
    );

    const columns = useMemo<ColumnDef<AdminContestListItem>[]>(
        () => [
            {
                accessorKey: "name",
                header: t("admin.contests.columns.name"),
                cell: ({ row }) => (
                    <Name contest={row.original} phase={contestPhase(row.original, now)} />
                ),
            },
            {
                accessorKey: "organisation_name",
                header: t("admin.contests.columns.organisation"),
                meta: { className: "hidden lg:table-cell" },
                cell: ({ getValue }) => (
                    <span className="text-muted-foreground block max-w-48 truncate">
                        {getValue<string>()}
                    </span>
                ),
            },
            {
                id: "start",
                accessorFn: (contest) => contest.start_time.getTime(),
                header: t("admin.contests.columns.start"),
                meta: { className: "hidden sm:table-cell" },
                cell: ({ row }) => (
                    <Mono className="flex flex-col text-xs">
                        <span>{formatDateTime(row.original.start_time)}</span>
                        <Countdown contest={row.original} />
                    </Mono>
                ),
            },
            {
                accessorKey: "duration_seconds",
                header: t("admin.contests.columns.duration"),
                meta: { className: "hidden xl:table-cell" },
                cell: ({ getValue }) => (
                    <Mono className="text-xs">{formatSeconds(getValue<number>())}</Mono>
                ),
            },
            {
                accessorKey: "member_count",
                header: t("admin.contests.columns.members"),
                meta: { className: "text-right" },
                cell: ({ getValue }) => <Mono>{getValue<number>()}</Mono>,
            },
            {
                accessorKey: "problem_count",
                header: t("admin.contests.columns.problems"),
                meta: { className: "hidden sm:table-cell text-right" },
                cell: ({ getValue }) => <Mono>{getValue<number>()}</Mono>,
            },
            {
                id: "open",
                header: "",
                enableSorting: false,
                meta: { className: "w-px" },
                cell: () => <ChevronRight className="text-muted-foreground size-4" />,
            },
        ],
        [t, now]
    );

    return (
        <div className="flex w-full flex-col gap-5">
            <Figures
                items={[
                    {
                        label: t("admin.contests.figures.running"),
                        value: counts.running,
                        tone: counts.running > 0 ? "text-ok" : undefined,
                        live: counts.running > 0,
                    },
                    { label: t("admin.contests.figures.upcoming"), value: counts.upcoming },
                    {
                        label: t("admin.contests.figures.finished"),
                        value: formatCount(counts.finished),
                    },
                ]}
            />
            <div className="flex flex-wrap items-center gap-2">
                <SearchField
                    value={search}
                    onChange={setSearch}
                    placeholder={t("admin.contests.search")}
                />
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={filter}
                    aria-label={t("admin.contests.columns.status")}
                    onValueChange={(value) => value && setFilter(value as Filter)}
                    className="sm:ml-auto"
                >
                    {FILTERS.map((value) => (
                        <ToggleGroupItem key={value} value={value} className="gap-1.5 px-3">
                            {t(`admin.contests.filters.${value}`)}
                            <span className="hidden font-mono text-xs opacity-70 sm:inline">
                                {counts[value]}
                            </span>
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </div>
            <DataTable
                columns={columns}
                data={visible}
                pageSize={25}
                getRowId={(contest) => contest.id.toString()}
                rowHref={manageHref}
                empty={query ? t("common.noResults") : t("admin.contests.empty")}
            />
        </div>
    );
};
