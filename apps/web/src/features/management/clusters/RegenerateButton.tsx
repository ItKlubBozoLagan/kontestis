import type { Cluster } from "@kontestis/models";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useClusterCache } from "@/api/problems";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Runs the generators and the reference solution for one cluster. It sits wherever a cluster is
 * listed (the tests overview, a generator's users, the cluster itself), because "regenerate" is
 * what follows nearly every edit in the studio. Spins for as long as the cluster is generating.
 */
export const RegenerateButton = ({
    problemId,
    cluster,
    labelled = false,
    className,
}: {
    problemId: bigint;
    cluster: Pick<Cluster, "id" | "status">;
    /** A full button with its label instead of a row icon. */
    labelled?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const cache = useClusterCache(problemId, cluster.id);
    const generating = cluster.status === "pending";
    const label = t("managementProblems.cluster.regenerate");

    return (
        <Button
            type="button"
            variant={labelled ? "default" : "ghost"}
            size={labelled ? "sm" : "icon-sm"}
            className={cn(!labelled && "text-muted-foreground", className)}
            aria-label={labelled ? undefined : label}
            title={labelled ? undefined : label}
            disabled={cache.isPending || generating}
            onClick={() =>
                cache.mutate("regenerate", {
                    onSuccess: () => toast.success(t("managementProblems.cluster.regenerating")),
                })
            }
        >
            <RefreshCw className={cn(generating && "animate-spin")} />
            {labelled && label}
        </Button>
    );
};
