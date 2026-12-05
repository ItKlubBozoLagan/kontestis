import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Props = {
    title?: ReactNode;
    icon?: ComponentType<{ className?: string }>;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
};

/** Titled panel: a quiet uppercase label above the content, on a raised surface. */
export const Section = ({
    title,
    icon: Icon,
    actions,
    children,
    className,
    contentClassName,
}: Props) => (
    <section className={cn("panel w-full overflow-hidden", className)}>
        {(title || actions) && (
            <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
                <h2 className="eyebrow flex items-center gap-1.5">
                    {Icon && <Icon className="size-3.5" />}
                    {title}
                </h2>
                {actions && <div className="flex items-center gap-2">{actions}</div>}
            </header>
        )}
        <div className={cn("p-4", contentClassName)}>{children}</div>
    </section>
);
