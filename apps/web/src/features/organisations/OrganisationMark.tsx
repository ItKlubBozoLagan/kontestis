import { monogram } from "@/features/organisations/model";
import { cn } from "@/lib/utils";

/**
 * An organisation's monogram tile — the same filled rounded square a contest problem gets, so a
 * list of organisations can be scanned by shape. Graphite by default; the one the viewer is
 * working in takes the accent.
 */
export const OrganisationMark = ({
    name,
    src,
    active = false,
    className,
}: {
    name: string;
    /** Organisation avatar, when it has one. */
    src?: string;
    active?: boolean;
    className?: string;
}) => (
    <span
        aria-hidden
        className={cn(
            "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg font-mono text-sm font-semibold",
            active ? "bg-primary/12 text-primary" : "bg-secondary text-foreground",
            className
        )}
    >
        {src ? (
            <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
        ) : (
            monogram(name)
        )}
    </span>
);
