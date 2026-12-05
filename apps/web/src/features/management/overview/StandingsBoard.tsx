import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { VisibleProblem } from "@/api/problems";
import { Input } from "@/components/ui/input";
import { problemColor, problemLetter, problemStatus } from "@/features/arena/model";
import { type StandingRow, useFlip } from "@/features/arena/standings";
import { STANDINGS_ANCHOR } from "@/features/management/overview/Leaders";
import type { ProblemTally } from "@/features/management/overview/stats";
import { rankFromElo } from "@/lib/rank";
import { cn } from "@/lib/utils";

const cellTone = {
    unattempted: "text-muted-foreground/50",
    zero: "text-bad/90",
    partial: "bg-partial/12 text-partial",
    full: "bg-ok/12 text-ok font-semibold",
};

const Head = ({
    contestId,
    tallies,
    participants,
}: {
    contestId: bigint;
    tallies: ProblemTally[];
    participants: number;
}) => {
    const { t } = useTranslation();

    return (
        <thead>
            <tr className="text-muted-foreground text-left text-xs font-medium">
                <th className="w-px border-b py-2 pr-2 pl-4 font-medium">
                    {t("management.overview.rank")}
                </th>
                <th className="border-b px-2 py-2 font-medium">
                    {t("management.overview.participant")}
                </th>
                <th className="w-px border-b px-2 py-2 font-medium">
                    {t("management.overview.total")}
                </th>
                {tallies.map(({ problem, index, full }) => (
                    <th
                        key={problem.id.toString()}
                        className="w-px border-b px-1 py-1.5 text-center font-medium"
                    >
                        <Link
                            to={`/management/${contestId}/problems/${problem.id}`}
                            title={`${problem.title} · ${t("arena.standings.solvedBy", {
                                count: full,
                                total: participants,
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
                                    style={{
                                        width: `${(full / Math.max(participants, 1)) * 100}%`,
                                    }}
                                />
                            </span>
                        </Link>
                    </th>
                ))}
                <th className="w-3 border-b" />
            </tr>
        </thead>
    );
};

const Row = ({
    row,
    problems,
    maxScore,
}: {
    row: StandingRow;
    problems: VisibleProblem[];
    maxScore: number;
}) => {
    const { t } = useTranslation();
    const rank = rankFromElo(row.elo);

    return (
        <tr data-flip-key={row.id.toString()} className="hover:bg-muted/50">
            <td
                className={cn(
                    "border-b py-1.5 pr-2 pl-4 font-mono tabular-nums",
                    row.place <= 3 && row.total > 0 ? "font-semibold" : "text-muted-foreground"
                )}
            >
                {row.place}
            </td>
            <td className="border-b px-2 py-1.5">
                <span className="flex items-center gap-2">
                    <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: rank.color }}
                        title={`${t(`ranks.${rank.name}`)} · ${row.elo}`}
                    />
                    <span className="max-w-40 truncate sm:max-w-64">{row.full_name}</span>
                    <span className="text-muted-foreground hidden text-xs xl:inline">
                        {row.edu_mail_domain ?? row.email_domain}
                    </span>
                </span>
            </td>
            <td className="border-b px-2 py-1.5">
                <span className="flex items-center gap-3">
                    <span className="w-9 text-right font-mono font-semibold tabular-nums">
                        {row.total}
                    </span>
                    <span className="bg-muted hidden h-2 w-40 overflow-hidden rounded-full sm:flex xl:w-64">
                        {problems.map((problem, index) => {
                            const score = row.score?.[problem.id.toString()] ?? 0;

                            return score > 0 && maxScore > 0 ? (
                                <span
                                    key={problem.id.toString()}
                                    className="h-full transition-[width] duration-700"
                                    style={{
                                        width: `${(score / maxScore) * 100}%`,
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
                    <td key={problem.id.toString()} className="border-b px-1 py-1 text-center">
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

/**
 * The whole field, as the arena's standings draw it — a stacked bar per participant, a toned
 * cell per problem — but from the jury's side: staff are left out, the columns open the problem
 * in the studio and the header shows how many have each problem. It sits at the bottom of the
 * overview, where the "everyone" link of the leaders panel lands.
 */
export const StandingsBoard = ({
    contestId,
    rows,
    tallies,
    maxScore,
    final = false,
}: {
    contestId: bigint;
    rows: StandingRow[];
    tallies: ProblemTally[];
    maxScore: number;
    final?: boolean;
}) => {
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const needle = useDeferredValue(search).trim().toLowerCase();
    const shown = needle
        ? rows.filter((row) => row.full_name.toLowerCase().includes(needle))
        : rows;
    const flip = useFlip<HTMLTableSectionElement>(shown.map((row) => row.id).join(","));
    const problems = tallies.map((tally) => tally.problem);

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
                            placeholder={t("management.overview.findParticipant")}
                            aria-label={t("management.overview.findParticipant")}
                            className="h-8 pl-8"
                        />
                    </div>
                )}
            </header>
            {shown.length === 0 ? (
                <p className="text-muted-foreground border-t px-4 py-10 text-center text-sm">
                    {needle ? t("common.noResults") : t("management.overview.noStandings")}
                </p>
            ) : (
                <div className="overflow-x-auto border-t">
                    <table className="w-full min-w-max border-separate border-spacing-0 text-sm [&_tbody_tr:last-child_td]:border-b-0">
                        <Head contestId={contestId} tallies={tallies} participants={rows.length} />
                        <tbody ref={flip}>
                            {shown.map((row) => (
                                <Row
                                    key={row.id.toString()}
                                    row={row}
                                    problems={problems}
                                    maxScore={maxScore}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};
