import { useQuery } from "@tanstack/react-query";
import { EyeOff, Hourglass, LocateFixed, Search } from "lucide-react";
import { type RefObject, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { type Arena, useArena } from "@/features/arena/context";
import { problemColor, problemLetter, problemStatus } from "@/features/arena/model";
import { rankMembers, type StandingRow, useFlip } from "@/features/arena/standings";
import { usePageTitle } from "@/hooks/usePageTitle";
import { scrollBehavior } from "@/lib/motion";
import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

const cellTone = {
    unattempted: "text-muted-foreground/50",
    zero: "text-bad/90",
    partial: "bg-partial/12 text-partial",
    full: "bg-ok/12 text-ok font-semibold",
};

const placeTone = ["text-gold", "text-silver", "text-bronze"];

/** Whether the leaderboard may be shown to this viewer (mirrors the backend rule). */
const leaderboardVisibility = ({ contest, phase, access }: Arena) => {
    if (phase === "upcoming") return access.canViewPrivate ? "visible" : "not-started";

    return phase === "finished" || access.canViewPrivate || contest.show_leaderboard_during_contest
        ? "visible"
        : "hidden";
};

type Problems = ReturnType<typeof useArena>["problems"];

const StandingsHead = ({
    problems,
    solveRates,
    contestants,
}: {
    problems: Problems;
    /** How each problem actually played out: contestants with full marks. */
    solveRates: { full: number; rate: number }[];
    contestants: number;
}) => {
    const { t } = useTranslation();

    return (
        <thead className="bg-background sticky top-0 z-10">
            <tr className="text-muted-foreground text-left text-xs font-medium">
                <th className="bg-background sticky left-0 z-10 w-px min-w-11 border-b py-2 pr-2 pl-4 font-medium lg:pl-6">
                    {t("contests.leaderboard.rank")}
                </th>
                <th className="bg-background sticky left-11 z-10 border-b px-2 py-2 font-medium lg:left-[3.25rem]">
                    {t("contests.leaderboard.contestant")}
                </th>
                <th className="w-px border-b px-2 py-2 font-medium">
                    {t("contests.leaderboard.total")}
                </th>
                {problems.map((problem, index) => (
                    <th
                        key={problem.id.toString()}
                        className="w-px border-b px-1 py-1.5 text-center font-medium"
                    >
                        <Link
                            to={`/problem/${problem.id}`}
                            title={`${problem.title} · ${t("arena.standings.solvedBy", {
                                count: solveRates[index].full,
                                total: contestants,
                            })}`}
                            className="hover:text-foreground mx-auto flex w-12 flex-col items-center gap-1"
                        >
                            <span className="flex items-center gap-1 font-mono text-[13px] font-semibold">
                                <span
                                    className="size-2 rounded-[3px]"
                                    style={{ background: problemColor(index) }}
                                />
                                {problemLetter(index)}
                            </span>
                            <span className="bg-muted h-[3px] w-full overflow-hidden rounded-full">
                                <span
                                    className="bg-ok block h-full"
                                    style={{ width: `${solveRates[index].rate * 100}%` }}
                                />
                            </span>
                        </Link>
                    </th>
                ))}
                <th className="w-4 border-b" />
            </tr>
        </thead>
    );
};

const StandingsRow = ({
    row,
    problems,
    max,
    mine,
    ref,
}: {
    row: StandingRow;
    problems: Problems;
    max: number;
    mine: boolean;
    ref?: RefObject<HTMLTableRowElement | null>;
}) => {
    const { t } = useTranslation();
    const rank = rankFromElo(row.elo);

    return (
        <tr
            ref={ref}
            data-flip-key={row.id.toString()}
            className={cn("group relative", mine ? "bg-accent" : "bg-background hover:bg-muted")}
        >
            <td
                className={cn(
                    "sticky left-0 min-w-11 border-b bg-inherit py-2 pr-2 pl-4 font-mono font-semibold tabular-nums lg:pl-6",
                    row.total > 0 && placeTone[row.place - 1],
                    mine && "shadow-[inset_3px_0_0_0_var(--primary)]"
                )}
            >
                {row.place}
            </td>
            <td className="sticky left-11 border-b bg-inherit px-2 py-2 lg:left-[3.25rem]">
                <span className="flex items-center gap-2">
                    <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: rank.color }}
                        title={`${t(`ranks.${rank.name}`)} · ${row.elo}`}
                    />
                    <span className={cn("max-w-40 truncate sm:max-w-56", mine && "font-semibold")}>
                        {row.full_name}
                    </span>
                    <span className="text-muted-foreground hidden text-xs xl:inline">
                        {row.edu_mail_domain ?? row.email_domain}
                    </span>
                </span>
            </td>
            <td className="border-b px-2 py-2">
                <span className="flex items-center gap-3">
                    <span className="w-9 text-right font-mono font-semibold tabular-nums">
                        {row.total}
                    </span>
                    <span className="bg-muted hidden h-2 w-48 overflow-hidden rounded-full sm:flex xl:w-72">
                        {problems.map((problem, index) => {
                            const score = row.score?.[problem.id.toString()] ?? 0;

                            return score > 0 && max > 0 ? (
                                <span
                                    key={problem.id.toString()}
                                    className="h-full transition-[width] duration-700"
                                    style={{
                                        width: `${(score / max) * 100}%`,
                                        background: problemColor(index),
                                    }}
                                />
                            ) : null;
                        })}
                    </span>
                </span>
            </td>
            {problems.map((problem) => {
                const score = row.score?.[problem.id.toString()];

                return (
                    <td key={problem.id.toString()} className="border-b px-1 py-1.5 text-center">
                        <span
                            className={cn(
                                "mx-auto flex h-6 w-12 items-center justify-center rounded-md font-mono text-xs tabular-nums",
                                cellTone[problemStatus(score, problem.score)]
                            )}
                        >
                            {score ?? "·"}
                        </span>
                    </td>
                );
            })}
            <td className="border-b" />
        </tr>
    );
};

/** The ranked leaderboard as this viewer may see it, plus how each problem played out. */
const useStandings = (arena: Arena, showAll: boolean) => {
    const { contest, phase, problems, access } = arena;
    const visibility = leaderboardVisibility(arena);
    const { data: members, isPending } = useQuery({
        ...contestQueries.leaderboard(contest.id, showAll && access.canViewPrivate),
        enabled: visibility === "visible",
        refetchInterval: phase === "running" ? 20_000 : false,
    });
    const rows = useMemo(() => rankMembers(members ?? []), [members]);
    const solveRates = useMemo(
        () =>
            problems.map((problem) => {
                const key = problem.id.toString();
                const full = rows.filter((row) => (row.score?.[key] ?? 0) >= problem.score).length;

                return { full, rate: rows.length > 0 ? full / rows.length : 0 };
            }),
        [problems, rows]
    );

    return { visibility, rows, isPending, solveRates };
};

const StandingsTable = ({
    rows,
    total,
    solveRates,
    myRow,
}: {
    rows: StandingRow[];
    /** Number of contestants before filtering. */
    total: number;
    solveRates: { full: number; rate: number }[];
    myRow: RefObject<HTMLTableRowElement | null>;
}) => {
    const user = useCurrentUser();
    const { problems, max } = useArena();
    const flip = useFlip<HTMLTableSectionElement>(rows.map((row) => row.id).join(","));

    return (
        <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
                <StandingsHead problems={problems} solveRates={solveRates} contestants={total} />
                <tbody ref={flip}>
                    {rows.map((row) => (
                        <StandingsRow
                            key={row.id.toString()}
                            row={row}
                            problems={problems}
                            max={max}
                            mine={row.user_id === user.id}
                            ref={row.user_id === user.id ? myRow : undefined}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
};

/**
 * Standings as a race: every contestant's total is a bar built from their per-problem points
 * (one colour per problem), so the shape of the field — who is ahead, on what — is readable
 * without parsing numbers. Rows glide when the order changes and the viewer's row is marked.
 */
export const ArenaStandings = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const arena = useArena();
    const { contest, phase, access } = arena;
    const [showAll, setShowAll] = useState(false);
    const [search, setSearch] = useState("");
    const myRow = useRef<HTMLTableRowElement>(null);
    const { visibility, rows, isPending, solveRates } = useStandings(arena, showAll);

    usePageTitle(`${t("arena.tabs.standings")} · ${contest.name}`);

    if (visibility === "not-started")
        return <EmptyState icon={Hourglass} title={t("contests.leaderboard.notStarted")} />;

    if (visibility === "hidden")
        return <EmptyState icon={EyeOff} title={t("contests.leaderboard.disabled")} />;

    const needle = search.trim().toLowerCase();
    const shown = needle
        ? rows.filter((row) => row.full_name.toLowerCase().includes(needle))
        : rows;
    const me = rows.find((row) => row.user_id === user.id);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b px-4 py-2.5 lg:px-6">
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
                        onClick={() =>
                            myRow.current?.scrollIntoView({
                                block: "center",
                                behavior: scrollBehavior(),
                            })
                        }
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
                <div className="flex flex-col gap-2 p-6">
                    {Array.from({ length: 8 }, (_, index) => (
                        <Skeleton key={index} className="h-9 w-full" />
                    ))}
                </div>
            )}
            {!isPending && shown.length === 0 && (
                <EmptyState
                    title={needle ? t("common.noResults") : t("contests.leaderboard.empty")}
                    action={
                        needle ? (
                            <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                                {t("arena.standings.clearSearch")}
                            </Button>
                        ) : undefined
                    }
                />
            )}
            {!isPending && shown.length > 0 && (
                <StandingsTable
                    rows={shown}
                    total={rows.length}
                    solveRates={solveRates}
                    myRow={myRow}
                />
            )}
        </div>
    );
};
