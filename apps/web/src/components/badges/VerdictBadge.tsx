import { useTranslation } from "react-i18next";

import { toneSoft, verdictStyle } from "@/features/arena/verdict";
import { cn } from "@/lib/utils";

/**
 * Submission/testcase verdict as a chip in the arena's tones, with the verdict's icon so it does
 * not rely on colour alone. Pass `"pending"` for submissions still evaluating.
 */
export const VerdictBadge = ({ verdict, className }: { verdict: string; className?: string }) => {
    const { t } = useTranslation();
    const { tone, icon: Icon } = verdictStyle(verdict);
    const pending = verdict === "pending";

    return (
        <span
            className={cn(
                "inline-flex w-fit items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap",
                toneSoft[tone],
                className
            )}
        >
            <Icon className={cn("size-3 shrink-0", pending && "animate-spin")} />
            {t(`verdicts.${verdict}`, { defaultValue: verdict.replaceAll("_", " ") })}
        </span>
    );
};
