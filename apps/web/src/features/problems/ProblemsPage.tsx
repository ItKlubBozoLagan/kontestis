import type { ProblemSummary } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { problemQueries } from "@/api/problems";
import { TagBadge } from "@/components/badges/TagBadge";
import { Ring } from "@/components/common/Ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { problemStatus, scoreRatio, statusText, statusVar } from "@/features/arena/model";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Status = "all" | "todo" | "started" | "solved";
type Difficulty = "any" | "easy" | "medium" | "hard";

const isSolved = (problem: ProblemSummary) =>
    problem.best_score !== null && problem.score > 0 && problem.best_score >= problem.score;

/** `*1400` style tags carry the problem's rating. */
const ratingOf = (problem: ProblemSummary) => {
    const tag = problem.tags.find((it) => /^\*\d+$/.test(it));

    return tag ? Number(tag.slice(1)) : undefined;
};

const inDifficulty = (rating: number | undefined, difficulty: Difficulty) => {
    if (difficulty === "any") return true;

    if (rating === undefined) return false;

    if (difficulty === "easy") return rating < 1300;

    if (difficulty === "medium") return rating >= 1300 && rating < 1800;

    return rating >= 1800;
};

const matchesStatus = (problem: ProblemSummary, status: Status) => {
    switch (status) {
        case "solved":
            return isSolved(problem);
        case "started":
            return problem.attempts > 0 && !isSolved(problem);
        case "todo":
            return problem.attempts === 0;
        default:
            return true;
    }
};

type Group = { id: string; name: string; date: Date; problems: ProblemSummary[] };

/**
 * The problem archive, organised the way people remember problems: by the contest they came
 * from. Search, status, difficulty and topic filters narrow it down; each row shows how far the
 * viewer got.
 */
export const ProblemsPage = () => {
    const { t } = useTranslation();
    const { data: problems } = useSuspenseQuery(problemQueries.summaries());
    const [status, setStatus] = useState<Status>("all");
    const [difficulty, setDifficulty] = useState<Difficulty>("any");
    const [topic, setTopic] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    usePageTitle(t("problems.page.title"));

    const topics = useMemo(() => {
        const counts = new Map<string, number>();

        for (const problem of problems)
            for (const tag of problem.tags)
                if (!tag.startsWith("*")) counts.set(tag, (counts.get(tag) ?? 0) + 1);

        return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
    }, [problems]);

    const stats = useMemo(
        () => ({
            solved: problems.filter(isSolved).length,
            started: problems.filter((problem) => problem.attempts > 0 && !isSolved(problem))
                .length,
        }),
        [problems]
    );

    const { groups, count } = useMemo(() => {
        const filtered = problems.filter(
            (problem) =>
                matchesStatus(problem, status) &&
                inDifficulty(ratingOf(problem), difficulty) &&
                (!topic || problem.tags.includes(topic)) &&
                (!query ||
                    problem.title.toLowerCase().includes(query) ||
                    problem.contest_name.toLowerCase().includes(query))
        );
        const byContest = new Map<string, Group>();

        for (const problem of filtered) {
            const id = problem.contest_id.toString();

            if (!byContest.has(id))
                byContest.set(id, {
                    id,
                    name: problem.contest_name,
                    date: problem.contest_start_time,
                    problems: [],
                });

            byContest.get(id)!.problems.push(problem);
        }

        const groups = [...byContest.values()].sort((a, b) => b.date.getTime() - a.date.getTime());

        for (const group of groups)
            group.problems.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));

        return { groups, count: filtered.length };
    }, [problems, status, difficulty, topic, query]);

    const filtering = status !== "all" || difficulty !== "any" || topic !== null || query !== "";

    return (
        <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="text-3xl font-semibold tracking-tight">
                        {t("problems.page.title")}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {t("problems.page.description")}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Ring
                        ratio={problems.length > 0 ? stats.solved / problems.length : 0}
                        size={48}
                        stroke={5}
                        color="var(--ok)"
                    />
                    <div className="flex flex-col">
                        <span className="font-mono text-xl leading-tight font-semibold tabular-nums">
                            {stats.solved}
                            <span className="text-muted-foreground text-sm font-normal">
                                {" / "}
                                {problems.length}
                            </span>
                        </span>
                        <span className="text-muted-foreground text-xs">
                            {t("archive.progress", { count: stats.started })}
                        </span>
                    </div>
                </div>
            </header>

            <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("archive.search")}
                            aria-label={t("archive.search")}
                            className="bg-card h-8 pl-8"
                        />
                    </div>
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={status}
                        onValueChange={(value) => value && setStatus(value as Status)}
                    >
                        {(["all", "todo", "started", "solved"] as const).map((value) => (
                            <ToggleGroupItem key={value} value={value} className="px-3">
                                {t(`archive.status.${value}`)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <Select
                        value={difficulty}
                        onValueChange={(value) => setDifficulty(value as Difficulty)}
                    >
                        <SelectTrigger
                            size="sm"
                            className="bg-card"
                            aria-label={t("archive.difficulty.label")}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {(["any", "easy", "medium", "hard"] as const).map((value) => (
                                <SelectItem key={value} value={value}>
                                    {t(`archive.difficulty.${value}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {filtering && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground h-8"
                            onClick={() => {
                                setStatus("all");
                                setDifficulty("any");
                                setTopic(null);
                                setSearch("");
                            }}
                        >
                            <X />
                            {t("archive.reset")}
                        </Button>
                    )}
                    <span className="text-muted-foreground ml-auto text-xs tabular-nums">
                        {t("archive.count", { count })}
                    </span>
                </div>
                {topics.length > 0 && (
                    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                        {topics.map((tag) => (
                            <button
                                key={tag}
                                type="button"
                                aria-pressed={topic === tag}
                                onClick={() => setTopic(topic === tag ? null : tag)}
                                className={cn(
                                    "focus-visible:ring-ring h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2",
                                    topic === tag
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "bg-card text-muted-foreground hover:text-foreground hover:border-input"
                                )}
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {groups.length === 0 && (
                <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center">
                    {t("archive.empty")}
                </p>
            )}

            {groups.map((group) => {
                const solved = group.problems.filter(isSolved).length;

                return (
                    <section key={group.id} className="flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-3 px-1">
                            <h2 className="flex min-w-0 items-baseline gap-2.5">
                                <Link
                                    to={`/contest/${group.id}`}
                                    className="truncate text-[15px] font-semibold hover:underline"
                                >
                                    {group.name}
                                </Link>
                                <span className="text-muted-foreground shrink-0 font-mono text-xs">
                                    {formatDate(group.date)}
                                </span>
                            </h2>
                            <span
                                className={cn(
                                    "shrink-0 font-mono text-xs tabular-nums",
                                    solved === group.problems.length
                                        ? "text-ok"
                                        : "text-muted-foreground"
                                )}
                            >
                                {solved}/{group.problems.length}
                            </span>
                        </div>
                        <ol className="panel divide-y overflow-hidden">
                            {group.problems.map((problem) => {
                                const problemState = problemStatus(
                                    problem.best_score ?? undefined,
                                    problem.score
                                );

                                return (
                                    <li key={problem.id.toString()}>
                                        <Link
                                            to={`/problem/${problem.id}`}
                                            className="hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                                        >
                                            {problemState === "full" ? (
                                                <span className="bg-ok/15 text-ok flex size-6 shrink-0 items-center justify-center rounded-full">
                                                    <Check className="size-3.5" />
                                                </span>
                                            ) : (
                                                <Ring
                                                    ratio={scoreRatio(
                                                        problem.best_score,
                                                        problem.score
                                                    )}
                                                    size={24}
                                                    stroke={3}
                                                    color={statusVar[problemState]}
                                                />
                                            )}
                                            <span className="min-w-0 flex-1 truncate font-medium">
                                                {problem.title}
                                            </span>
                                            <span className="hidden shrink-0 flex-wrap justify-end gap-1 md:flex">
                                                {[...problem.tags].sort().map((tag) => (
                                                    <TagBadge key={tag} tag={tag} />
                                                ))}
                                            </span>
                                            <span className="w-20 shrink-0 text-right font-mono text-sm tabular-nums">
                                                <span
                                                    className={cn(
                                                        "font-semibold",
                                                        statusText[problemState]
                                                    )}
                                                >
                                                    {problem.best_score ?? "–"}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    /{problem.score}
                                                </span>
                                            </span>
                                            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ol>
                    </section>
                );
            })}
        </div>
    );
};
