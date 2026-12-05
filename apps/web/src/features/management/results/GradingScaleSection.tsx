import type { ExamGradingScale } from "@kontestis/models";
import { Check, GraduationCap, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
    useCreateGradingScale,
    useDeleteGradingScale,
    useUpdateGradingScale,
} from "@/api/contests";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const validPercentage = (value: string) =>
    value.trim() !== "" && Number(value) >= 0 && Number(value) <= 100;

const PercentInput = ({
    value,
    onChange,
    label,
    id,
    placeholder,
}: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    id?: string;
    placeholder?: string;
}) => (
    <div className="relative w-24 shrink-0">
        <Input
            id={id}
            type="number"
            min={0}
            max={100}
            step="any"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-label={label}
            placeholder={placeholder}
            className="h-8 pr-7 font-mono tabular-nums"
        />
        <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm">
            %
        </span>
    </div>
);

const ScaleRow = ({
    contestId,
    scale,
    count,
}: {
    contestId: bigint;
    scale: ExamGradingScale;
    count: number | undefined;
}) => {
    const { t } = useTranslation();
    const update = useUpdateGradingScale(contestId);
    const remove = useDeleteGradingScale(contestId);
    const [grade, setGrade] = useState(scale.grade);
    const [percentage, setPercentage] = useState(String(scale.percentage));

    const dirty = grade !== scale.grade || Number(percentage) !== scale.percentage;

    return (
        <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
                event.preventDefault();

                if (!dirty || !grade.trim() || !validPercentage(percentage)) return;

                update.mutate(
                    { id: scale.id, grade: grade.trim(), percentage: Number(percentage) },
                    { onSuccess: () => toast.success(t("management.results.gradingScale.saved")) }
                );
            }}
        >
            <Input
                value={grade}
                onChange={(event) => setGrade(event.target.value)}
                aria-label={t("management.results.gradingScale.grade")}
                className="h-8 min-w-0 flex-1 font-semibold"
            />
            <PercentInput
                value={percentage}
                onChange={setPercentage}
                label={t("management.results.gradingScale.percentage")}
            />
            {count !== undefined && (
                <span
                    className="text-muted-foreground w-7 shrink-0 text-right font-mono text-xs tabular-nums"
                    title={t("management.results.gradingScale.holders", { count })}
                >
                    ×{count}
                </span>
            )}
            {dirty ? (
                <Button
                    type="submit"
                    size="icon"
                    className="size-8 shrink-0"
                    disabled={update.isPending || !grade.trim() || !validPercentage(percentage)}
                    aria-label={t("management.results.gradingScale.saveGrade", {
                        grade: scale.grade,
                    })}
                >
                    <Check />
                </Button>
            ) : (
                <ConfirmDialog
                    title={t("management.results.gradingScale.deleteTitle", {
                        grade: scale.grade,
                    })}
                    description={t("management.results.gradingScale.deleteDescription")}
                    confirmLabel={t("management.results.gradingScale.deleteGrade", {
                        grade: scale.grade,
                    })}
                    onConfirm={() =>
                        remove.mutateAsync(scale.id, {
                            onSuccess: () =>
                                toast.success(t("management.results.gradingScale.deleted")),
                        })
                    }
                    trigger={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive size-8 shrink-0"
                            aria-label={t("management.results.gradingScale.deleteGrade", {
                                grade: scale.grade,
                            })}
                        >
                            <Trash2 />
                        </Button>
                    }
                />
            )}
        </form>
    );
};

/** The thresholds on one 0–100% line, so gaps and crowded grades are visible at a glance. */
const ScaleLine = ({ scales }: { scales: ExamGradingScale[] }) => (
    <div className="relative mt-1 mb-5 h-1.5" aria-hidden>
        <div className="bg-muted absolute inset-0 rounded-full" />
        {scales.map((scale, index) => {
            const end = index === 0 ? 100 : scales[index - 1].percentage;
            const start = Math.max(0, Math.min(100, scale.percentage));

            return (
                <div
                    key={scale.id.toString()}
                    className="absolute inset-y-0"
                    style={{ left: `${start}%`, width: `${Math.max(0, end - start)}%` }}
                >
                    <div
                        className="bg-primary h-full rounded-full"
                        style={{ opacity: 1 - (index / scales.length) * 0.75 }}
                    />
                    <span className="bg-card absolute inset-y-0 -left-px w-0.5" />
                    <span className="text-muted-foreground absolute top-2.5 left-0 -translate-x-1/2 font-mono text-[10px] whitespace-nowrap">
                        {scale.grade}
                    </span>
                </div>
            );
        })}
    </div>
);

/**
 * The grading scale of an exam: each grade with the share of points it takes. Edited in place
 * next to the results it grades, with how many participants currently land on each grade.
 */
export const GradingScaleSection = ({
    contestId,
    scales,
    counts,
}: {
    contestId: bigint;
    scales: ExamGradingScale[];
    /** grade -> number of participants currently holding it */
    counts?: Map<string, number>;
}) => {
    const { t } = useTranslation();
    const create = useCreateGradingScale(contestId);
    const [grade, setGrade] = useState("");
    const [percentage, setPercentage] = useState("");

    const sorted = [...scales].sort((a, b) => b.percentage - a.percentage);
    const ready = grade.trim() !== "" && validPercentage(percentage);

    return (
        <section className="panel flex h-fit w-full flex-col gap-3 p-4">
            <header className="flex flex-col gap-1">
                <h2 className="eyebrow flex items-center gap-1.5">
                    <GraduationCap className="size-3.5" />
                    {t("management.results.gradingScale.title")}
                </h2>
                <p className="text-muted-foreground text-xs">
                    {t("management.results.gradingScale.description")}
                </p>
            </header>
            {sorted.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-4 text-center text-sm">
                    {t("management.results.gradingScale.empty")}
                </p>
            ) : (
                <>
                    <ScaleLine scales={sorted} />
                    <div className="flex flex-col gap-2">
                        {sorted.map((scale) => (
                            <ScaleRow
                                key={`${scale.id}-${scale.grade}-${scale.percentage}`}
                                contestId={contestId}
                                scale={scale}
                                count={counts ? counts.get(scale.grade) ?? 0 : undefined}
                            />
                        ))}
                    </div>
                </>
            )}
            <form
                className="flex items-end gap-2 border-t pt-3"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (!ready) return;

                    create.mutate(
                        { grade: grade.trim(), percentage: Number(percentage) },
                        {
                            onSuccess: () => {
                                setGrade("");
                                setPercentage("");
                            },
                        }
                    );
                }}
            >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Label htmlFor={`new-grade-${contestId}`} className="text-xs">
                        {t("management.results.gradingScale.grade")}
                    </Label>
                    <Input
                        id={`new-grade-${contestId}`}
                        value={grade}
                        onChange={(event) => setGrade(event.target.value)}
                        placeholder={t("management.results.gradingScale.gradeExample")}
                        className="h-8"
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`new-percentage-${contestId}`} className="text-xs">
                        {t("management.results.gradingScale.percentage")}
                    </Label>
                    <PercentInput
                        id={`new-percentage-${contestId}`}
                        value={percentage}
                        onChange={setPercentage}
                        label={t("management.results.gradingScale.percentage")}
                        placeholder="50"
                    />
                </div>
                <Button
                    type="submit"
                    size="sm"
                    disabled={create.isPending || !ready}
                    aria-label={t("management.results.gradingScale.add")}
                >
                    <Plus />
                    <span className="hidden sm:inline xl:hidden 2xl:inline">
                        {t("management.results.gradingScale.add")}
                    </span>
                </Button>
            </form>
        </section>
    );
};
