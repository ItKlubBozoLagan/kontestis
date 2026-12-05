import { RankBadge } from "@/components/badges/RankBadge";

/**
 * Problem tag. Topics are quiet graphite chips, so the only coloured one in a row is the
 * `*1400` style rating, drawn in the colour of the rank that rating belongs to.
 */
export const TagBadge = ({ tag }: { tag: string }) => {
    if (/^\*\d+$/.test(tag)) return <RankBadge elo={Number(tag.slice(1))} label={tag} />;

    return (
        <span className="bg-muted text-muted-foreground inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
            {tag}
        </span>
    );
};
