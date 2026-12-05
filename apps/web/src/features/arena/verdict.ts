import {
    Braces,
    Check,
    CircleSlash,
    Clock3,
    LoaderCircle,
    MemoryStick,
    Minus,
    Sparkles,
    TriangleAlert,
    X,
} from "lucide-react";
import type { ComponentType } from "react";

type Tone = "ok" | "bad" | "partial" | "fault" | "pending" | "muted";

type VerdictStyle = { tone: Tone; icon: ComponentType<{ className?: string }> };

const styles: Record<string, VerdictStyle> = {
    accepted: { tone: "ok", icon: Check },
    wrong_answer: { tone: "bad", icon: X },
    time_limit_exceeded: { tone: "partial", icon: Clock3 },
    memory_limit_exceeded: { tone: "partial", icon: MemoryStick },
    runtime_error: { tone: "fault", icon: TriangleAlert },
    compilation_error: { tone: "fault", icon: Braces },
    evaluation_error: { tone: "muted", icon: CircleSlash },
    system_error: { tone: "muted", icon: CircleSlash },
    skipped: { tone: "muted", icon: Minus },
    custom: { tone: "pending", icon: Sparkles },
    pending: { tone: "pending", icon: LoaderCircle },
};

export const verdictStyle = (verdict: string): VerdictStyle =>
    styles[verdict] ?? { tone: "muted", icon: Minus };

export const toneText: Record<Tone, string> = {
    ok: "text-ok",
    bad: "text-bad",
    partial: "text-partial",
    fault: "text-fault",
    pending: "text-pending",
    muted: "text-muted-foreground",
};

export const toneFill: Record<Tone, string> = {
    ok: "bg-ok",
    bad: "bg-bad",
    partial: "bg-partial",
    fault: "bg-fault",
    pending: "bg-pending",
    muted: "bg-muted-foreground/35",
};

/**
 * A testcase cell. The shape carries pass/fail on its own — solid passed, hollow failed, a dot
 * for skipped — and the colour only adds which kind of failure it was.
 */
export const toneCell: Record<Tone, string> = {
    ok: "bg-ok",
    bad: "border-2 border-bad",
    partial: "border-2 border-partial",
    fault: "border-2 border-fault",
    pending: "bg-pending",
    muted: "bg-muted-foreground/40 scale-[0.45] rounded-full",
};

export const toneSoft: Record<Tone, string> = {
    ok: "bg-ok/12 text-ok border-ok/30",
    bad: "bg-bad/12 text-bad border-bad/30",
    partial: "bg-partial/12 text-partial border-partial/30",
    fault: "bg-fault/12 text-fault border-fault/30",
    pending: "bg-pending/12 text-pending border-pending/30",
    muted: "bg-muted text-muted-foreground border-border",
};

/**
 * A submission's overall tone. A partially scored submission reads as "partial" even when its
 * verdict is e.g. wrong answer — points are what the contestant cares about.
 */
export const runTone = (verdict: string, score: number, max: number): Tone => {
    if (verdict === "accepted" || (max > 0 && score >= max)) return "ok";

    if (score > 0) return "partial";

    return verdictStyle(verdict).tone;
};
