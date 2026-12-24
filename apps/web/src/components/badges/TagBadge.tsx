import { RankBadge } from "@/components/badges/RankBadge";
import { isRatingTag } from "@/lib/tags";
import { cn } from "@/lib/utils";

/**
 * Problem tag. Topics are quiet graphite chips, so the only coloured one in a row is the
 * `*1400` style rating, drawn in the colour of the rank that rating belongs to.
 */
export const TagBadge = ({ tag, className }: { tag: string; className?: string }) => {
    if (isRatingTag(tag))
        return <RankBadge elo={Number(tag.slice(1))} label={tag} className={className} />;

    return (
        <span
            className={cn(
                "bg-muted text-muted-foreground inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap",
                className
            )}
        >
            <span className="truncate">{tag}</span>
        </span>
    );
};
