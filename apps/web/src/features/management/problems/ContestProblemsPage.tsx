import { zodResolver } from "@hookform/resolvers/zod";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, FileCode2, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";

import {
    problemQueries,
    useCreateProblem,
    useDeleteProblem,
    type VisibleProblem,
} from "@/api/problems";
import { submissionQueries } from "@/api/submissions";
import { TagBadge } from "@/components/badges/TagBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Ring } from "@/components/common/Ring";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { problemLetter, sortProblems } from "@/features/arena/model";
import {
    draftToPayload,
    emptyProblem,
    validationMessages,
} from "@/features/management/problems/problemDraft";
import {
    type Readiness,
    type ReadinessStatus,
    statusTone,
    toneFill,
    toneSoft,
    toneText,
} from "@/features/management/problems/readiness";
import { ReadinessPips } from "@/features/management/problems/ReadinessBar";
import { problemPath } from "@/features/management/problems/studioPaths";
import { useReadiness } from "@/features/management/problems/useReadiness";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";

type Activity = { people: number; accepted: number; total: number };

type Entry = {
    problem: VisibleProblem;
    /** Position in contest order, which is what the letter stands for. */
    index: number;
    readiness: Readiness | undefined;
    /** `undefined` while the submissions are loading. */
    activity: Activity | undefined;
};

type Sort = "order" | "attention" | "name" | "activity";

const SORTS: Sort[] = ["order", "attention", "name", "activity"];

// what needs the author most comes first
const URGENCY: Record<ReadinessStatus, number> = {
    blocked: 0,
    attention: 1,
    generating: 2,
    loading: 3,
    ready: 4,
};

const comparators: Record<Sort, (a: Entry, b: Entry) => number> = {
    order: (a, b) => a.index - b.index,
    attention: (a, b) =>
        URGENCY[a.readiness?.status ?? "loading"] - URGENCY[b.readiness?.status ?? "loading"] ||
        a.index - b.index,
    name: (a, b) => a.problem.title.localeCompare(b.problem.title),
    activity: (a, b) => (b.activity?.total ?? 0) - (a.activity?.total ?? 0) || a.index - b.index,
};

/**
 * A new problem only needs a name. Everything else has a sensible default and is written where
 * it can be seen working — the statement next to its preview, the tests next to their state —
 * so creating one drops the author straight into the studio.
 */
const CreateProblemDialog = ({
    contestId,
    contestName,
}: {
    contestId: bigint;
    contestName: string;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const create = useCreateProblem(contestId);
    const schema = useMemo(
        () => z.object({ title: z.string().trim().min(1, validationMessages(t).required) }),
        [t]
    );
    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        defaultValues: { title: "" },
    });

    useHotkeys({
        n: (event) => {
            // or the letter lands in the name field the dialog focuses
            event.preventDefault();
            setOpen(true);
        },
    });

    const submit = form.handleSubmit(({ title }) =>
        create.mutateAsync(draftToPayload({ ...emptyProblem(), title })).then((problem) => {
            toast.success(t("managementProblems.form.created"));
            setOpen(false);
            form.reset();
            navigate(problemPath(contestId, problem.id));
        })
    );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Plus />
                    {t("managementProblems.list.create")}
                    <kbd className="hidden font-mono text-[10px] opacity-70 sm:inline">N</kbd>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("managementProblems.form.createTitle")}</DialogTitle>
                    <DialogDescription className="wrap-anywhere">
                        {t("managementProblems.form.createDescription", { contest: contestName })}
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={submit} className="flex flex-col gap-4">
                        <FormField
                            control={form.control}
                            name="title"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("managementProblems.statement.name")}</FormLabel>
                                    <FormControl>
                                        <Input {...field} autoComplete="off" autoFocus />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <p className="text-muted-foreground text-sm">
                            {t("managementProblems.form.createHint")}
                        </p>
                        <DialogFooter>
                            <Button type="submit" disabled={create.isPending}>
                                {t("managementProblems.form.create")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};

/** "12 / 40" accepted out of all runs, over how many contestants tried. */
const ActivityCell = ({ activity }: { activity: Activity | undefined }) => {
    const { t } = useTranslation();

    if (!activity) return <span className="text-muted-foreground font-mono text-sm">…</span>;

    if (activity.total === 0)
        return (
            <span className="text-muted-foreground text-xs">
                {t("managementProblems.list.noSubmissions")}
            </span>
        );

    return (
        <>
            <span className="font-mono text-sm tabular-nums">
                <span className={cn("font-semibold", activity.accepted > 0 && "text-ok")}>
                    {activity.accepted}
                </span>
                <span className="text-muted-foreground"> / {activity.total}</span>
            </span>
            <span className="text-muted-foreground text-xs">
                {t("managementProblems.list.contestants", { count: activity.people })}
            </span>
        </>
    );
};

/** "1000 ms · 256 MiB · 3 clusters · 30 testcases": the problem's shape in one mono line. */
const Shape = ({ problem, readiness }: Pick<Entry, "problem" | "readiness">) => {
    const { t } = useTranslation();

    return (
        <span className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 font-mono text-xs tabular-nums">
            <span>{problem.time_limit_millis} ms</span>
            <span aria-hidden>·</span>
            <span>{problem.memory_limit_megabytes} MiB</span>
            {problem.evaluation_variant !== "plain" && (
                <>
                    <span aria-hidden>·</span>
                    <span className="font-sans">
                        {t(`evaluationVariants.${problem.evaluation_variant}`)}
                    </span>
                </>
            )}
            {readiness?.clusters !== undefined && (
                <>
                    <span aria-hidden>·</span>
                    <span>
                        {t("managementProblems.clusters.count", { count: readiness.clusters })}
                    </span>
                </>
            )}
            {readiness?.testcases !== undefined && (
                <>
                    <span aria-hidden>·</span>
                    <span>
                        {t("managementProblems.clusters.testcases", {
                            count: readiness.testcases,
                        })}
                    </span>
                </>
            )}
        </span>
    );
};

const ProblemRow = ({
    entry,
    contestId,
    canEdit,
}: {
    entry: Entry;
    contestId: bigint;
    canEdit: boolean;
}) => {
    const { t } = useTranslation();
    const remove = useDeleteProblem();
    const { problem, index, readiness, activity } = entry;
    const tone = readiness ? statusTone[readiness.status] : "idle";

    return (
        <li className="hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50 group relative flex items-center gap-3 px-4 py-3 sm:gap-3.5">
            <span
                className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-semibold",
                    toneSoft[tone]
                )}
            >
                {problemLetter(index)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                        to={problemPath(contestId, problem.id)}
                        className="max-w-full truncate text-[15px] font-medium outline-none after:absolute after:inset-0"
                    >
                        {problem.title}
                    </Link>
                    {[...problem.tags].sort().map((tag) => (
                        <TagBadge key={tag} tag={tag} />
                    ))}
                </span>
                <Shape problem={problem} readiness={readiness} />
                {readiness && (
                    <span className={cn("truncate text-xs md:hidden", toneText[tone])}>
                        {readiness.headline}
                    </span>
                )}
            </span>
            <span className="hidden w-52 shrink-0 flex-col gap-1 md:flex xl:w-64">
                {readiness && (
                    <>
                        <ReadinessPips readiness={readiness} className="relative z-10 -ml-1" />
                        <span className={cn("truncate text-xs", toneText[tone])}>
                            {readiness.headline}
                        </span>
                    </>
                )}
            </span>
            <span className="hidden w-40 shrink-0 flex-col items-end gap-0.5 lg:flex">
                <ActivityCell activity={activity} />
            </span>
            <span className="w-12 shrink-0 text-right font-mono text-sm tabular-nums sm:w-16">
                <span className="font-semibold">{problem.score}</span>
                <span className="text-muted-foreground max-sm:hidden">
                    {" "}
                    {t("managementProblems.studio.pts")}
                </span>
            </span>
            {canEdit && (
                <ConfirmDialog
                    trigger={
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-bad relative z-10"
                            aria-label={t("managementProblems.problem.delete")}
                            title={t("managementProblems.problem.delete")}
                        >
                            <Trash2 />
                        </Button>
                    }
                    description={t("managementProblems.list.deleteDescription", {
                        title: problem.title,
                    })}
                    confirmLabel={t("common.delete")}
                    onConfirm={() =>
                        remove
                            .mutateAsync(problem.id)
                            .then(() => toast.success(t("managementProblems.list.deleted")))
                    }
                />
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
        </li>
    );
};

/** Column labels above the list; the widths mirror the cells of {@link ProblemRow}. */
const Columns = ({ canEdit }: { canEdit: boolean }) => {
    const { t } = useTranslation();

    return (
        <div className="eyebrow hidden items-center gap-3.5 px-4 md:flex">
            <span className="w-9 shrink-0" />
            <span className="flex-1">{t("managementProblems.list.columns.name")}</span>
            <span className="w-52 shrink-0 xl:w-64">
                {t("managementProblems.list.columns.readiness")}
            </span>
            <span className="hidden w-40 shrink-0 text-right lg:block">
                {t("managementProblems.list.columns.solves")}
            </span>
            <span className="w-16 shrink-0 text-right">
                {t("managementProblems.list.columns.score")}
            </span>
            {canEdit && <span className="w-8 shrink-0" />}
            <span className="w-4 shrink-0" />
        </div>
    );
};

/**
 * The contest's points as one bar, a segment per problem sized by what it is worth and coloured
 * by how ready it is: the shape of the problem set, and where it is still thin, in one line.
 */
const PointsStrip = ({ entries, contestId }: { entries: Entry[]; contestId: bigint }) => (
    <div className="flex gap-1">
        {[...entries].sort(comparators.order).map(({ problem, index, readiness }) => (
            <Link
                key={problem.id.toString()}
                to={problemPath(contestId, problem.id)}
                title={`${problemLetter(index)} · ${problem.title} · ${problem.score}`}
                style={{ flexGrow: Math.max(problem.score, 1) }}
                className={cn(
                    "focus-visible:ring-ring h-2 basis-0 rounded-full outline-none hover:opacity-80 focus-visible:ring-2",
                    toneFill[readiness ? statusTone[readiness.status] : "idle"],
                    readiness?.status === "generating" && "animate-breathe"
                )}
            >
                <span className="sr-only">{problem.title}</span>
            </Link>
        ))}
    </div>
);

/**
 * The contest's problem set as a board: each problem under its contest letter with what it is
 * worth, how participants are doing on it and — the reason an organiser opens this page before
 * a contest — whether it is ready to be judged, and if not, what exactly is missing.
 */
export const ContestProblemsPage = () => {
    const { t } = useTranslation();
    const contest = useManagedContest();
    const { canEdit } = useContestAccess(contest);
    const { data: problems } = useSuspenseQuery({
        ...problemQueries.byContest(contest.id),
        select: sortProblems,
    });
    const readiness = useReadiness(contest.id, problems);
    const [sort, setSort] = useState<Sort>("order");
    const submissions = useQueries({
        queries: problems.map((problem) => submissionQueries.allForProblem(problem.id)),
    }).map((result) => result.data);

    const entries = problems
        .map((problem, index): Entry => {
            const runs = submissions[index];

            return {
                problem,
                index,
                readiness: readiness.get(problem.id.toString()),
                activity: runs && {
                    people: new Set(runs.map((it) => it.user_id.toString())).size,
                    accepted: runs.filter((it) => it.verdict === "accepted").length,
                    total: runs.length,
                },
            };
        })
        .sort(comparators[sort]);
    const ready = entries.filter((entry) => entry.readiness?.status === "ready").length;
    const points = problems.reduce((sum, problem) => sum + problem.score, 0);
    const create = <CreateProblemDialog contestId={contest.id} contestName={contest.name} />;

    return (
        <div className="flex flex-col gap-5">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <h1 className="text-3xl font-semibold tracking-tight">
                        {t("managementProblems.list.title")}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {t("managementProblems.list.description")}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    {problems.length > 0 && (
                        <div className="flex items-center gap-3">
                            <Ring
                                ratio={ready / problems.length}
                                size={44}
                                stroke={5}
                                color="var(--ok)"
                            />
                            <div className="flex flex-col">
                                <span className="font-mono text-xl leading-tight font-semibold tabular-nums">
                                    {ready}
                                    <span className="text-muted-foreground text-sm font-normal">
                                        {" / "}
                                        {problems.length}
                                    </span>
                                </span>
                                <span className="text-muted-foreground text-xs">
                                    {t("managementProblems.list.ready")}
                                </span>
                            </div>
                        </div>
                    )}
                    {canEdit && problems.length > 0 && create}
                </div>
            </header>

            {problems.length === 0 ? (
                <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
                    <FileCode2 className="size-8 opacity-60" />
                    <span className="text-foreground text-base font-medium">
                        {t("managementProblems.list.empty")}
                    </span>
                    {canEdit && (
                        <>
                            <span className="max-w-md text-sm">
                                {t("managementProblems.form.createHint")}
                            </span>
                            {create}
                        </>
                    )}
                </div>
            ) : (
                <section className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <span className="text-muted-foreground font-mono text-xs tabular-nums">
                            {t("managementProblems.list.count", { count: problems.length })}
                            {" · "}
                            {t("managementProblems.list.points", { count: points })}
                        </span>
                        <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
                            <SelectTrigger
                                size="sm"
                                className="bg-card"
                                aria-label={t("managementProblems.list.sort.label")}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                                {SORTS.map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {t(`managementProblems.list.sort.${value}`)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <PointsStrip entries={entries} contestId={contest.id} />
                    <Columns canEdit={canEdit} />
                    <ol className="panel divide-y overflow-hidden">
                        {entries.map((entry) => (
                            <ProblemRow
                                key={entry.problem.id.toString()}
                                entry={entry}
                                contestId={contest.id}
                                canEdit={canEdit}
                            />
                        ))}
                    </ol>
                    <p className="text-muted-foreground px-1 text-xs">
                        {t("managementProblems.list.orderHint")}
                    </p>
                </section>
            )}
        </div>
    );
};
