import type { GeneratorState } from "@kontestis/models";
import { ChevronDown, CircleCheck, CircleDashed, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { stateTone, toneSoft, toneText } from "@/features/management/problems/readiness";
import { cn } from "@/lib/utils";

const icons = {
    ok: CircleCheck,
    pending: LoaderCircle,
    partial: CircleDashed,
    bad: TriangleAlert,
};

/** Generation state of a cluster or testcase as a labelled chip. */
export const GeneratorStateBadge = ({
    state,
    className,
}: {
    state: GeneratorState;
    className?: string;
}) => {
    const { t } = useTranslation();
    const tone = stateTone(state);
    const Icon = icons[tone];

    return (
        <span
            className={cn(
                "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 font-sans text-xs font-medium whitespace-nowrap",
                toneSoft[tone],
                className
            )}
        >
            <Icon className={cn("size-3.5", tone === "pending" && "animate-spin")} />
            {t(`managementProblems.status.${state}`, { defaultValue: state })}
        </span>
    );
};

/** Glyph-only variant of {@link GeneratorStateBadge} for the tree and dense rows. */
export const GeneratorStateIcon = ({
    state,
    className,
}: {
    state: GeneratorState;
    className?: string;
}) => {
    const { t } = useTranslation();
    const tone = stateTone(state);
    const Icon = icons[tone];
    const label = t(`managementProblems.status.${state}`, { defaultValue: state });

    return (
        <span title={label} className={cn("inline-flex shrink-0", toneText[tone], className)}>
            <Icon aria-hidden className={cn("size-3.5", tone === "pending" && "animate-spin")} />
            <span className="sr-only">{label}</span>
        </span>
    );
};

// eslint-disable-next-line no-control-regex
const stripAnsi = (text: string) => text.replace(/\u001B\[[\d;]*[A-Za-z]/g, "");

/** First line of a generator/solution error, with the remaining output collapsible. */
export const GenerationError = ({ error }: { error: string }) => {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);
    const [summary, ...rest] = stripAnsi(error).split("\n");
    const details = rest.join("\n").trim();

    return (
        <div
            role="alert"
            className="border-bad/30 bg-bad/8 flex flex-col gap-2 rounded-lg border px-3 py-2.5"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="eyebrow text-bad">
                        {t("managementProblems.status.errorDetails")}
                    </span>
                    <span className="font-mono text-xs break-words">{summary}</span>
                </div>
                {details && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-expanded={expanded}
                        onClick={() => setExpanded((value) => !value)}
                        className="shrink-0"
                    >
                        <ChevronDown
                            className={cn("transition-transform", expanded && "rotate-180")}
                        />
                        {expanded
                            ? t("managementProblems.status.hideDetails")
                            : t("managementProblems.status.showDetails")}
                    </Button>
                )}
            </div>
            {details && expanded && (
                <pre className="bg-background/60 max-h-80 overflow-auto rounded-md border p-2 font-mono text-xs whitespace-pre-wrap">
                    {details}
                </pre>
            )}
        </div>
    );
};
