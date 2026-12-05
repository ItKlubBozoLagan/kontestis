import type { ExamFinalSubmission } from "@kontestis/models";
import { ArrowRight, Check, CheckCircle2, CircleDashed, Lock, RotateCcw } from "lucide-react";
import { type RefObject, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { modKey, useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";

const chip =
    "flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium";

/** How the grader's number relates to what the evaluator gave. */
const Difference = ({ score, automatic }: { score: number; automatic: number }) => {
    const { t } = useTranslation();
    const delta = score - automatic;

    if (delta === 0)
        return <span className="text-muted-foreground">{t("management.review.grade.same")}</span>;

    return (
        <span className={cn("font-medium", delta > 0 ? "text-ok" : "text-bad")}>
            {t(delta > 0 ? "management.review.grade.above" : "management.review.grade.below", {
                count: Math.abs(delta),
            })}
        </span>
    );
};

/**
 * The grading decision for one final submission: the points (starting from the automatic
 * score, with one-click presets) and whether it counts as reviewed. The primary action saves,
 * marks it reviewed and moves on, so a whole pass is "read, adjust, Ctrl+Enter".
 *
 * The form is remounted whenever the saved state changes, so saving itself lives in the page
 * (`onSave`), which outlives it and can move on once the save went through.
 */
export const GradeForm = ({
    final,
    automatic,
    max,
    canGrade,
    saving,
    hasNext,
    onSave,
    scoreRef,
}: {
    final: ExamFinalSubmission;
    /** What the evaluator awarded the submission. */
    automatic: number;
    max: number;
    /** Grading needs the Edit permission; without it the form is read-only. */
    canGrade: boolean;
    saving: boolean;
    /** Whether another submission is waiting, i.e. whether saving moves on. */
    hasNext: boolean;
    onSave: (score: number, reviewed: boolean) => void;
    scoreRef: RefObject<HTMLInputElement | null>;
}) => {
    const { t } = useTranslation();
    const [score, setScore] = useState(String(final.final_score));

    const value = Number(score);
    const valid = score.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= max;
    const changed = valid && value !== final.final_score;
    const busy = saving || !canGrade;

    const save = (reviewed: boolean) => {
        if (valid && !busy) onSave(value, reviewed);
    };

    useHotkeys({
        "mod+enter": (event) => {
            event.preventDefault();
            save(true);
        },
    });

    const presets = [
        { key: "zero", value: 0 },
        { key: "automatic", value: automatic },
        { key: "full", value: max },
    ] as const;

    return (
        <form
            className="panel flex flex-col gap-4 p-4"
            onSubmit={(event) => {
                event.preventDefault();
                save(true);
            }}
        >
            <header className="flex items-center justify-between gap-2">
                <h2 className="eyebrow">{t("management.review.grade.title")}</h2>
                {final.reviewed ? (
                    <span className={cn(chip, "border-ok/40 bg-ok/12 text-ok")}>
                        <CheckCircle2 className="size-3.5" />
                        {t("management.results.reviewed")}
                    </span>
                ) : (
                    <span className={cn(chip, "border-partial/40 bg-partial/12 text-partial")}>
                        <CircleDashed className="size-3.5" />
                        {t("management.results.notReviewed")}
                    </span>
                )}
            </header>

            <div className="flex flex-col gap-2">
                <Label htmlFor="final-score" className="text-muted-foreground text-xs font-normal">
                    {t("management.review.grade.score")}
                </Label>
                <div className="flex items-baseline gap-2">
                    <Input
                        ref={scoreRef}
                        id="final-score"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={max}
                        step={1}
                        value={score}
                        disabled={!canGrade}
                        onChange={(event) => setScore(event.target.value)}
                        aria-invalid={!valid}
                        aria-describedby="final-score-hint"
                        className="h-12 w-28 font-mono text-2xl font-semibold tabular-nums md:text-2xl"
                    />
                    <span className="text-muted-foreground font-mono text-lg tabular-nums">
                        / {max}
                    </span>
                </div>
                <p id="final-score-hint" className="text-xs">
                    {valid ? (
                        <Difference score={value} automatic={automatic} />
                    ) : (
                        <span className="text-bad">
                            {t("management.review.grade.invalid", { max })}
                        </span>
                    )}
                </p>
                <div className="flex flex-wrap gap-1.5">
                    {presets.map((preset) => (
                        <Button
                            key={preset.key}
                            type="button"
                            variant={valid && value === preset.value ? "secondary" : "outline"}
                            size="xs"
                            disabled={!canGrade}
                            onClick={() => setScore(String(preset.value))}
                        >
                            {t(`management.review.grade.presets.${preset.key}`)}
                            <span className="font-mono tabular-nums opacity-70">
                                {preset.value}
                            </span>
                        </Button>
                    ))}
                </div>
            </div>

            {canGrade ? (
                <div className="flex flex-col gap-2">
                    <Button type="submit" disabled={!valid || busy} className="justify-between">
                        <span className="flex items-center gap-2">
                            <Check />
                            {t(
                                final.reviewed
                                    ? "management.review.grade.save"
                                    : "management.review.grade.markReviewed"
                            )}
                            {hasNext && (
                                <>
                                    <span className="opacity-60">·</span>
                                    {t("common.next").toLowerCase()}
                                    <ArrowRight />
                                </>
                            )}
                        </span>
                        <kbd className="kbd border-primary-foreground/30 text-primary-foreground hidden bg-transparent lg:inline-flex">
                            {modKey()} ↵
                        </kbd>
                    </Button>
                    {final.reviewed ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground"
                            disabled={!valid || busy}
                            onClick={() => save(false)}
                        >
                            <RotateCcw />
                            {t("management.review.grade.reopen")}
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground"
                            disabled={!changed || busy}
                            onClick={() => save(false)}
                        >
                            {t("management.review.grade.saveOnly")}
                        </Button>
                    )}
                </div>
            ) : (
                <p className="text-muted-foreground flex items-start gap-2 text-sm">
                    <Lock className="mt-0.5 size-4 shrink-0" />
                    {t("management.review.grade.readOnly")}
                </p>
            )}
        </form>
    );
};
