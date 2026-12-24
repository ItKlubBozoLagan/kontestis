import type { ProblemSummary } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { problemQueries } from "@/api/problems";
import { TagList } from "@/components/badges/TagList";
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
import { PickedTopics, TopicFilter } from "@/features/problems/TopicFilter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDate } from "@/lib/format";
import { ratingOf, topicsOf } from "@/lib/tags";
import { cn } from "@/lib/utils";

type Status = "all" | "todo" | "started" | "solved";
type Difficulty = "any" | "easy" | "medium" | "hard";

const isSolved = (problem: ProblemSummary) =>
    problem.best_score !== null && problem.score > 0 && problem.best_score >= problem.score;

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
    const [topics, setTopics] = useState<string[]>([]);
    const topicsButton = useRef<HTMLButtonElement>(null);
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    usePageTitle(t("problems.page.title"));

    const stats = useMemo(
        () => ({
            solved: problems.filter(isSolved).length,
            started: problems.filter((problem) => problem.attempts > 0 && !isSolved(problem))
                .length,
        }),
        [problems]
    );

    const { groups, count, topicCounts } = useMemo(() => {
        const filtered = problems.filter(
            (problem) =>
                matchesStatus(problem, status) &&
                inDifficulty(ratingOf(problem.tags), difficulty) &&
                topics.every((topic) => problem.tags.includes(topic)) &&
                (!query ||
                    problem.title.toLowerCase().includes(query) ||
                    problem.contest_name.toLowerCase().includes(query))
        );
        // every topic is listed, also the ones the current filters leave without problems
        const topicCounts = new Map(
            problems.flatMap((problem) => topicsOf(problem.tags)).map((topic) => [topic, 0])
        );

        for (const topic of filtered.flatMap((problem) => topicsOf(problem.tags)))
            topicCounts.set(topic, topicCounts.get(topic)! + 1);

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

        return { groups, count: filtered.length, topicCounts };
    }, [problems, status, difficulty, topics, query]);

    const filtering = status !== "all" || difficulty !== "any" || topics.length > 0 || query !== "";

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
                    <div className="relative w-full lg:w-auto lg:flex-1">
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
                    <div className="flex items-center gap-2">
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
                        {topicCounts.size > 0 && (
                            <TopicFilter
                                ref={topicsButton}
                                counts={topicCounts}
                                picked={topics}
                                onChange={setTopics}
                            />
                        )}
                    </div>
                </div>
                <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground mr-1.5 pl-1 text-xs tabular-nums">
                        {t("archive.count", { count })}
                    </span>
                    <PickedTopics picked={topics} onChange={setTopics} trigger={topicsButton} />
                    {filtering && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground h-7 text-xs"
                            onClick={() => {
                                setStatus("all");
                                setDifficulty("any");
                                setTopics([]);
                                setSearch("");
                                topicsButton.current?.focus();
                            }}
                        >
                            <X className="size-3.5" />
                            {t("archive.reset")}
                        </Button>
                    )}
                </div>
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
                                            <TagList
                                                tags={problem.tags}
                                                first={topics}
                                                className="hidden shrink-0 md:flex"
                                            />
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
