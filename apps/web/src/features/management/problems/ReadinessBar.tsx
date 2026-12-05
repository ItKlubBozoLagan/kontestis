import {
    Check,
    CircleDashed,
    Code2,
    ListChecks,
    LoaderCircle,
    type LucideIcon,
    NotebookPen,
    RefreshCw,
    ShieldCheck,
    TriangleAlert,
} from "lucide-react";
import { Link } from "react-router";

import {
    type Readiness,
    type ReadinessCheck,
    toneFill,
    toneSoft,
    toneText,
} from "@/features/management/problems/readiness";
import { cn } from "@/lib/utils";

/** One segment per readiness check, so "what is missing" is a shape before it is a sentence. */
export const ReadinessBar = ({
    readiness,
    className,
}: {
    readiness: Readiness;
    className?: string;
}) => (
    <span className={cn("flex gap-0.5", className)}>
        {readiness.checks.map((check) => (
            <span
                key={check.id}
                title={`${check.label} · ${check.detail}`}
                className={cn(
                    "h-1 flex-1 rounded-full",
                    toneFill[check.tone],
                    check.tone === "pending" && "animate-breathe"
                )}
            />
        ))}
    </span>
);

const glyphs = {
    ok: Check,
    partial: CircleDashed,
    bad: TriangleAlert,
    pending: LoaderCircle,
};

/** The state of one readiness check as a small glyph; nothing while it cannot be judged. */
export const CheckGlyph = ({ check }: { check: ReadinessCheck | undefined }) => {
    if (!check || check.tone === "idle") return null;

    const Icon = glyphs[check.tone];

    return (
        <span title={check.detail} className={cn("inline-flex shrink-0", toneText[check.tone])}>
            <Icon
                aria-hidden
                className={cn("size-3.5", check.tone === "pending" && "animate-spin")}
            />
            <span className="sr-only">{check.detail}</span>
        </span>
    );
};

/** What each readiness check is about, drawn the way the studio tree draws the same thing. */
const checkIcons: Record<ReadinessCheck["id"], LucideIcon> = {
    statement: NotebookPen,
    tests: ListChecks,
    generation: RefreshCw,
    solution: Code2,
    checker: ShieldCheck,
};

/**
 * The readiness checks as a row of small links, one per part of a problem. A part that is done
 * is a quiet green glyph; one that needs work is a tinted chip that opens the page fixing it —
 * so a board of problems shows what is missing where, one click from each fix.
 */
export const ReadinessPips = ({
    readiness,
    className,
}: {
    readiness: Readiness;
    className?: string;
}) => (
    <span className={cn("flex items-center gap-1", className)}>
        {readiness.checks.map((check) => {
            const Icon = checkIcons[check.id];

            return (
                <Link
                    key={check.id}
                    to={check.href}
                    title={`${check.label} · ${check.detail}`}
                    className={cn(
                        "focus-visible:ring-ring flex size-6 items-center justify-center rounded-md border outline-none focus-visible:ring-2",
                        check.tone === "ok"
                            ? "text-ok hover:bg-ok/12 border-transparent"
                            : toneSoft[check.tone],
                        check.tone === "pending" && "animate-breathe"
                    )}
                >
                    <Icon aria-hidden className="size-3.5" />
                    <span className="sr-only">
                        {check.label}: {check.detail}
                    </span>
                </Link>
            );
        })}
    </span>
);
