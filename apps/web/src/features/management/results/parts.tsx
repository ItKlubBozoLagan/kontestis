import { FileDown, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { downloadContestExport } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { problemLetter } from "@/features/arena/model";
import type { ReviewState, TaskResult } from "@/features/management/results/model";
import { cn } from "@/lib/utils";

export const taskState = (task: TaskResult): ReviewState =>
    !task.final ? "none" : task.final.reviewed ? "reviewed" : "pending";

const tileTone: Record<ReviewState, string> = {
    reviewed: "border-ok/35 bg-ok/12 text-ok",
    pending: "border-partial/40 bg-partial/12 text-partial",
    none: "text-muted-foreground/60 border-dashed",
};

/**
 * One task of one participant as a letter tile: green once reviewed, amber while it waits for a
 * grader, dashed when nothing was handed in. A handed-in task is a link straight into its
 * review, unless the tile sits in a row that already is that link (`link={false}`).
 */
export const TaskTile = ({
    task,
    current = false,
    link = true,
    className,
}: {
    task: TaskResult;
    /** The review that is open right now. */
    current?: boolean;
    link?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const state = taskState(task);
    const label = `${problemLetter(task.index)} · ${task.problem.title} · ${
        task.final ? `${task.final.final_score}/${task.problem.score} · ` : ""
    }${t(`management.results.state.${state}`)}`;
    const tile = cn(
        "flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold",
        tileTone[state],
        current && "ring-primary ring-offset-background ring-2 ring-offset-1",
        className
    );

    if (!task.final || !link)
        return (
            <span className={tile} title={label} aria-label={link ? label : undefined}>
                {problemLetter(task.index)}
            </span>
        );

    return (
        <Link
            to={`/review/${task.final.id}`}
            title={label}
            aria-label={label}
            aria-current={current ? "page" : undefined}
            className={cn(
                tile,
                "focus-visible:ring-ring transition-transform outline-none hover:scale-110 focus-visible:ring-2"
            )}
        >
            {problemLetter(task.index)}
        </Link>
    );
};

/** The three states a tile can be in, spelled out once per screen. */
export const TileLegend = ({ className }: { className?: string }) => {
    const { t } = useTranslation();

    return (
        <ul
            className={cn(
                "text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs",
                className
            )}
        >
            {(["reviewed", "pending", "none"] as const).map((state) => (
                <li key={state} className="flex items-center gap-1.5">
                    <span className={cn("size-2.5 rounded-[3px] border", tileTone[state])} />
                    {t(`management.results.state.${state}`)}
                </li>
            ))}
        </ul>
    );
};

/** Downloads one participant's exam as a .docx (their final submissions with the scores). */
export const ExportButton = ({
    contestId,
    userId,
    name,
    compact = false,
    className,
}: {
    contestId: bigint;
    userId: bigint | string;
    name: string;
    /** Icon only, for use inside a list row. */
    compact?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const [pending, setPending] = useState(false);

    const button = (
        <Button
            variant={compact ? "ghost" : "outline"}
            size={compact ? "icon" : "sm"}
            className={cn(
                compact && "text-muted-foreground hover:text-foreground size-8",
                className
            )}
            disabled={pending}
            aria-label={t("management.results.exportFor", { name })}
            onClick={() => {
                setPending(true);
                downloadContestExport(contestId, userId)
                    .catch(() => toast.error(t("management.results.exportFailed")))
                    .finally(() => setPending(false));
            }}
        >
            {pending ? <LoaderCircle className="animate-spin" /> : <FileDown />}
            {!compact && t("management.results.exportDocx")}
        </Button>
    );

    if (!compact) return button;

    return (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent>{t("management.results.exportDocx")}</TooltipContent>
        </Tooltip>
    );
};
