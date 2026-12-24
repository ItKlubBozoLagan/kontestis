import { TagBadge } from "@/components/badges/TagBadge";
import { isRatingTag } from "@/lib/tags";
import { cn } from "@/lib/utils";

/**
 * The tags of a problem where space is short: its rating, the first few topics and "+n" for the
 * rest, which are listed in the hover text. Topics in `first` (what the viewer filtered by) get
 * the visible places.
 */
export const TagList = ({
    tags,
    max = 2,
    first = [],
    className,
}: {
    tags: string[];
    max?: number;
    first?: string[];
    className?: string;
}) => {
    const sorted = [...tags].sort();
    const topics = sorted
        .filter((tag) => !isRatingTag(tag))
        .sort((a, b) => Number(first.includes(b)) - Number(first.includes(a)));
    const rest = topics.slice(max).join(", ");

    return (
        <span className={cn("flex items-center gap-1", className)}>
            {sorted.filter(isRatingTag).map((tag) => (
                <TagBadge key={tag} tag={tag} />
            ))}
            {topics.slice(0, max).map((tag) => (
                <span key={tag} title={tag} className="flex min-w-0">
                    <TagBadge tag={tag} className="max-w-32" />
                </span>
            ))}
            {rest && (
                <span
                    title={rest}
                    className="text-muted-foreground relative px-0.5 font-mono text-xs tabular-nums"
                >
                    <span aria-hidden>+{topics.length - max}</span>
                    <span className="sr-only">{rest}</span>
                </span>
            )}
        </span>
    );
};
