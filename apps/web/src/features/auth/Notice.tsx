import { CheckCircle2, CircleAlert, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const tones = {
    ok: { box: "border-ok/35 bg-ok/10", icon: "text-ok", Icon: CheckCircle2 },
    bad: { box: "border-bad/40 bg-bad/10", icon: "text-bad", Icon: CircleAlert },
    info: { box: "border-pending/35 bg-pending/10", icon: "text-pending", Icon: Info },
};

export type NoticeTone = keyof typeof tones;

/**
 * What just happened to the visitor's attempt, right above the form: one sentence, an optional
 * hint on what to do next, in the signal colours. Errors are announced to screen readers.
 */
export const Notice = ({
    tone,
    children,
    hint,
    className,
}: {
    tone: NoticeTone;
    children: ReactNode;
    hint?: ReactNode;
    className?: string;
}) => {
    const { box, icon, Icon } = tones[tone];

    return (
        <div
            role={tone === "bad" ? "alert" : "status"}
            className={cn(
                "animate-rise flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm",
                box,
                className
            )}
        >
            <Icon className={cn("mt-0.5 size-4 shrink-0", icon)} />
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium">{children}</span>
                {hint && <span className="text-muted-foreground">{hint}</span>}
            </div>
        </div>
    );
};
