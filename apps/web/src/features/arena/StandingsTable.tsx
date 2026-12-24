import { Medal } from "lucide-react";
import { type CSSProperties, type RefObject, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { VisibleProblem } from "@/api/problems";
import { RankBadge } from "@/components/badges/RankBadge";
import { RankDot } from "@/components/badges/RankDot";
import { problemLetter } from "@/features/arena/model";
import { ScoreTile } from "@/features/arena/ScoreTile";
import { type StandingRow, useFlip } from "@/features/arena/standings";
import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

const placeTone = ["text-gold", "text-silver", "text-bronze"];

/** The total is pinned right after the name. */
const totalPin = "sticky left-[calc(var(--place)+var(--name))] z-10 border-r";

const Head = ({
    problems,
    max,
    solved,
    contestants,
    problemHref,
}: {
    problems: VisibleProblem[];
    /** Points of all problems together. */
    max: number;
    /** Contestants with full marks, per problem. */
    solved: number[];
    contestants: number;
    problemHref: (problem: VisibleProblem) => string;
}) => {
    const { t } = useTranslation();
    const cell = "bg-muted text-muted-foreground border-b text-xs font-medium";
    // on the bottom lines, next to the titles and points of the problems
    const pinned = cn(cell, "pb-1.5 align-bottom leading-4");

    return (
        <thead className="sticky top-0 z-20">
            <tr>
                <th scope="col" className={cn(pinned, "sticky left-0 z-10 pr-1.5 text-right")}>
                    {t("contests.leaderboard.rank")}
                </th>
                <th
                    scope="col"
                    className={cn(
                        pinned,
                        "sticky left-(--place) z-10 truncate px-2 text-left sm:px-3"
                    )}
                >
                    {t("contests.leaderboard.contestant")}
                </th>
                <th scope="col" className={cn(pinned, totalPin, "px-1 text-center")}>
                    <span className="text-foreground font-semibold">
                        {t("contests.leaderboard.total")}
                    </span>
                    <span className="block font-mono font-normal">{max}</span>
                </th>
                {problems.map((problem, index) => (
                    <th key={problem.id.toString()} scope="col" className={cn(cell, "p-0")}>
                        <Link
                            to={problemHref(problem)}
                            title={`${problem.title} · ${t("arena.standings.solvedBy", {
                                count: solved[index],
                                total: contestants,
                            })}`}
                            // Tab can land on a link that is behind the pinned columns
                            onFocus={(event) =>
                                event.currentTarget.scrollIntoView({
                                    block: "nearest",
                                    inline: "nearest",
                                })
                            }
                            className="hover:text-foreground focus-visible:ring-ring flex flex-col px-1.5 py-1.5 text-center leading-4 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                        >
                            <span className="text-foreground font-mono text-[13px] font-semibold">
                                {problemLetter(index)}
                            </span>
                            {/* the columns of a phone are too narrow for a title */}
                            <span className="hidden truncate sm:block">{problem.title}</span>
                            <span className="font-mono font-normal">{problem.score}</span>
                        </Link>
                    </th>
                ))}
            </tr>
        </thead>
    );
};

const Row = ({
    row,
    problems,
    max,
    mine,
    showRanks,
    ref,
}: {
    row: StandingRow;
    problems: VisibleProblem[];
    max: number;
    mine: boolean;
    showRanks: boolean;
    ref?: RefObject<HTMLTableRowElement | null>;
}) => {
    const { t } = useTranslation();
    const elo = showRanks ? row.elo : undefined;
    const podium = row.place <= 3 && row.total > 0;
    const attempted = Object.keys(row.score ?? {}).length > 0;
    const score = "border-b text-center font-mono text-[13px] tabular-nums group-last:border-b-0";

    // the row colours are opaque: the pinned cells inherit them and scores slide underneath
    return (
        <tr
            ref={ref}
            data-flip-key={row.id.toString()}
            className={cn("group", mine ? "bg-accent" : "bg-card hover:bg-muted")}
        >
            <td
                className={cn(
                    "sticky left-0 z-10 border-b bg-inherit pr-1.5 font-mono text-[13px] tabular-nums group-last:border-b-0",
                    podium
                        ? cn("font-semibold", placeTone[row.place - 1])
                        : "text-muted-foreground",
                    mine && "shadow-[inset_3px_0_0_0_var(--primary)]"
                )}
            >
                <span className="flex items-center justify-end gap-1">
                    {podium && <Medal aria-hidden className="size-3.5 shrink-0" />}
                    {row.place}
                </span>
            </td>
            <th
                scope="row"
                className="sticky left-(--place) z-10 border-b bg-inherit px-2 py-1.5 text-left font-normal group-last:border-b-0 sm:px-3"
            >
                <span className="flex items-center gap-2">
                    {/* no room for the badge on a phone */}
                    {elo !== undefined && <RankDot elo={elo} className="sm:hidden" />}
                    <span
                        title={row.full_name}
                        className={cn("min-w-0 truncate", mine && "font-semibold")}
                    >
                        {row.full_name}
                    </span>
                    {elo !== undefined && (
                        <span
                            title={`${t(`ranks.${rankFromElo(elo).name}`)} · ${elo}`}
                            className="hidden shrink-0 sm:flex"
                        >
                            <RankBadge elo={elo} />
                        </span>
                    )}
                </span>
            </th>
            <td className={cn(score, totalPin, "bg-inherit")}>
                {/* nothing submitted at all is not the same as zero points */}
                <ScoreTile score={attempted ? row.total : undefined} max={max} total />
            </td>
            {problems.map((problem) => (
                <td key={problem.id.toString()} className={score}>
                    <ScoreTile score={row.score?.[problem.id.toString()]} max={problem.score} />
                </td>
            ))}
        </tr>
    );
};

/**
 * The results table of a contest, shared by the arena's standings and the organiser's overview:
 * place, contestant, total, one column per problem. The layout is fixed — a long name truncates
 * instead of pushing the scores away, and spare width goes to the problem columns. Place, name
 * and total are pinned, so when the problems do not fit only their columns scroll. How much a
 * problem is worth stands once in its header.
 *
 * It brings its own scroll container, styled with `className`. Rows glide when the order changes.
 */
export const StandingsTable = ({
    problems,
    rows,
    everyone,
    showRanks,
    problemHref,
    mine,
    myRow,
    className,
}: {
    problems: VisibleProblem[];
    /** The rows to draw, e.g. the ones matching a search. */
    rows: StandingRow[];
    /** The whole field, which the "how many solved it" counts are taken from. */
    everyone: StandingRow[];
    /** The contest's setting: rating ranks next to the names. */
    showRanks: boolean;
    problemHref: (problem: VisibleProblem) => string;
    /** User id of the viewer, whose row is highlighted. */
    mine?: bigint;
    myRow?: RefObject<HTMLTableRowElement | null>;
    className?: string;
}) => {
    const flip = useFlip<HTMLTableSectionElement>(rows.map((row) => row.id).join(","));
    const max = problems.reduce((sum, problem) => sum + problem.score, 0);
    const solved = useMemo(
        () =>
            problems.map(
                (problem) =>
                    everyone.filter(
                        (row) =>
                            problem.score > 0 &&
                            (row.score?.[problem.id.toString()] ?? 0) >= problem.score
                    ).length
            ),
        [problems, everyone]
    );

    return (
        // the scroll padding keeps a problem link that gets the focus clear of the pinned columns
        <div
            className={cn(
                "scroll-pl-[calc(var(--place)+var(--name)+var(--total))] overflow-auto [--name:128px] [--place:40px] [--problem:52px] [--total:56px] sm:[--name:220px] sm:[--place:52px] sm:[--problem:69px] sm:[--total:112px] lg:[--name:264px]",
                className
            )}
        >
            <table
                className="w-full table-fixed border-separate border-spacing-0 text-sm"
                style={
                    {
                        minWidth: `calc(var(--place) + var(--name) + var(--total) + ${problems.length} * var(--problem))`,
                    } as CSSProperties
                }
            >
                <colgroup>
                    <col className="w-(--place)" />
                    <col className="w-(--name)" />
                    <col className="w-(--total)" />
                    {problems.map((problem) => (
                        <col key={problem.id.toString()} />
                    ))}
                </colgroup>
                <Head
                    problems={problems}
                    max={max}
                    solved={solved}
                    contestants={everyone.length}
                    problemHref={problemHref}
                />
                <tbody ref={flip}>
                    {rows.map((row) => (
                        <Row
                            key={row.id.toString()}
                            row={row}
                            problems={problems}
                            max={max}
                            mine={row.user_id === mine}
                            showRanks={showRanks}
                            ref={row.user_id === mine ? myRow : undefined}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
};
