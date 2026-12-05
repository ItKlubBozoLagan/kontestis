import type { Cluster } from "@kontestis/models";
import { RefreshCw } from "lucide-react";
import { type ComponentProps, type RefObject, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useClusterCache } from "@/api/problems";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Target = Pick<Cluster, "id" | "status">;

type Runners = RefObject<Map<string, () => Promise<unknown>>>;

/**
 * Lends one cluster's "regenerate" mutation to {@link GenerateAll}. The mutation is bound to
 * its cluster and hooks cannot be called in a loop, so every cluster gets a component that
 * renders nothing.
 */
const Runner = ({
    problemId,
    clusterId,
    runners,
}: {
    problemId: bigint;
    clusterId: bigint;
    runners: Runners;
}) => {
    const { mutateAsync } = useClusterCache(problemId, clusterId);

    useEffect(() => {
        const registry = runners.current;
        const key = clusterId.toString();

        registry.set(key, () => mutateAsync("regenerate"));

        return () => {
            registry.delete(key);
        };
    }, [clusterId, mutateAsync, runners]);

    return null;
};

/**
 * Generates several clusters with one click. Nearly every edit in the studio — the reference
 * solution, a generator, a testcase — ends with "now generate the tests again", and doing that
 * cluster by cluster is the step authors forget. By default it runs only what is out of date
 * and falls back to everything when nothing is.
 */
export const GenerateAll = ({
    problemId,
    clusters,
    everything = false,
    disabledReason,
    variant = "outline",
    className,
}: {
    problemId: bigint;
    clusters: Target[];
    /** Run every cluster even when only some are out of date (after the solution changed). */
    everything?: boolean;
    /** Why generating makes no sense right now (unsaved edits); disables the button. */
    disabledReason?: string;
    variant?: ComponentProps<typeof Button>["variant"];
    className?: string;
}) => {
    const { t } = useTranslation();
    const runners: Runners = useRef(new Map());
    const [starting, setStarting] = useState(false);

    // a cluster that is being generated right now cannot be started again
    const idle = clusters.filter((cluster) => cluster.status !== "pending");
    const outdated = idle.filter((cluster) => cluster.status !== "ready");
    const targets = everything || outdated.length === 0 ? idle : outdated;
    // says so when the click will not touch every cluster
    const partial = targets === outdated && outdated.length < clusters.length;

    const start = async () => {
        setStarting(true);

        const results = await Promise.allSettled(
            targets.map((cluster) => runners.current.get(cluster.id.toString())?.())
        );
        const started = results.filter((result) => result.status === "fulfilled").length;

        setStarting(false);

        // failures are toasted one by one by the mutation cache
        if (started > 0)
            toast.success(t("managementProblems.cluster.generationStarted", { count: started }));
    };

    return (
        <>
            {clusters.map((cluster) => (
                <Runner
                    key={cluster.id.toString()}
                    problemId={problemId}
                    clusterId={cluster.id}
                    runners={runners}
                />
            ))}
            {/* a disabled button shows no tooltip, the wrapper does */}
            <span title={disabledReason} className={cn("inline-flex", className)}>
                <Button
                    type="button"
                    variant={variant}
                    size="sm"
                    disabled={starting || targets.length === 0 || !!disabledReason}
                    onClick={() => void start()}
                >
                    <RefreshCw className={cn((starting || idle.length === 0) && "animate-spin")} />
                    {partial
                        ? t("managementProblems.cluster.generateOutdated")
                        : t("managementProblems.cluster.generateAll")}
                    {partial && (
                        <span className="font-mono text-xs tabular-nums opacity-70">
                            {targets.length}
                        </span>
                    )}
                </Button>
            </span>
        </>
    );
};
