import { CheckCircle2, CircleDashed } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ReviewState } from "@/features/management/results/model";
import { cn } from "@/lib/utils";

export { type ReviewState, reviewState } from "@/features/management/results/model";

const chip = "flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs";

/**
 * Review progress of one participant (or one task). With `total` the pending chip says how many
 * of the final submissions are already reviewed, so staff see what is left at a glance.
 */
export const ReviewStatus = ({
    state,
    reviewed,
    total,
    className,
}: {
    state: ReviewState;
    reviewed?: number;
    total?: number;
    className?: string;
}) => {
    const { t } = useTranslation();

    if (state === "none")
        return (
            <span className={cn("text-muted-foreground text-xs", className)}>
                {t("management.results.noSubmissions")}
            </span>
        );

    return state === "reviewed" ? (
        <span className={cn(chip, "border-ok/40 bg-ok/12 text-ok font-medium", className)}>
            <CheckCircle2 className="size-3.5" />
            {t("management.results.reviewed")}
        </span>
    ) : (
        <span
            className={cn(
                chip,
                "border-partial/40 bg-partial/12 text-partial font-medium",
                className
            )}
        >
            <CircleDashed className="size-3.5" />
            {total !== undefined && total > 1
                ? t("management.results.partlyReviewed", { reviewed: reviewed ?? 0, total })
                : t("management.results.notReviewed")}
        </span>
    );
};
