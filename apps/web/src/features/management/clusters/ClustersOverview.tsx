import type { Cluster } from "@kontestis/models";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronRight, Layers, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { problemQueries, useDeleteCluster, useUpdateCluster } from "@/api/problems";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import { CreateClusterDialog } from "@/features/management/clusters/CreateClusterDialog";
import { GenerateAll } from "@/features/management/clusters/GenerateAll";
import { RegenerateButton } from "@/features/management/clusters/RegenerateButton";
import { GeneratorStateBadge } from "@/features/management/problems/GeneratorStateBadge";
import { stateTone, toneFill, toneSoft } from "@/features/management/problems/readiness";
import { useStudio } from "@/features/management/problems/studio";
import { StudioHeader } from "@/features/management/problems/StudioHeader";
import { cn } from "@/lib/utils";

/** The problem's points as one bar, a segment per scored cluster in the colour of its state. */
const PointsBar = ({ clusters }: { clusters: Cluster[] }) => {
    const { t } = useTranslation();
    const scored = clusters.filter((cluster) => cluster.awarded_score > 0);

    if (scored.length === 0) return null;

    return (
        <div className="flex gap-1">
            {scored.map((cluster) => (
                <span
                    key={cluster.id.toString()}
                    title={`${t("managementProblems.clusters.name", {
                        index: clusters.indexOf(cluster) + 1,
                    })} · ${t("managementProblems.studio.points", {
                        count: cluster.awarded_score,
                    })}`}
                    style={{ flexGrow: cluster.awarded_score }}
                    className={cn(
                        "h-2 basis-0 rounded-full",
                        toneFill[stateTone(cluster.status)],
                        cluster.status === "pending" && "animate-breathe"
                    )}
                />
            ))}
        </div>
    );
};

const MAX_SCORE = 1_000_000;

/**
 * A cluster's points, editable in place. Rebalancing a problem's scoring means changing several
 * clusters at once, which is a column of numbers to type down — not a page to open per cluster.
 * Enter or leaving the field saves, Escape puts the saved value back.
 */
const PointsField = ({
    cluster,
    label,
    onSave,
}: {
    cluster: Cluster;
    label: string;
    onSave: (score: number) => Promise<unknown>;
}) => {
    // `null` while the field shows what is saved
    const [draft, setDraft] = useState<string | null>(null);
    const score = draft === null ? cluster.awarded_score : Number(draft);
    const valid =
        draft?.trim() !== "" && Number.isInteger(score) && score >= 0 && score <= MAX_SCORE;

    const commit = () => {
        if (draft === null) return;

        if (!valid || score === cluster.awarded_score) return setDraft(null);

        // the typed number stays until the list has been refetched with it
        void onSave(score)
            .catch(() => undefined)
            .finally(() => setDraft(null));
    };

    return (
        <input
            inputMode="numeric"
            aria-label={label}
            aria-invalid={!valid}
            value={draft ?? cluster.awarded_score}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === "Escape") setDraft(null);

                if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }}
            className="hover:border-input focus:border-ring focus:bg-background aria-invalid:border-bad relative z-10 h-7 w-12 rounded-md border border-transparent bg-transparent px-1 text-right font-mono text-sm font-semibold tabular-nums outline-none"
        />
    );
};

const ClusterRow = ({
    cluster,
    index,
    testcases,
    canMoveUp,
    canMoveDown,
    moving,
    onMove,
    onScore,
}: {
    cluster: Cluster;
    index: number;
    testcases: number | undefined;
    canMoveUp: boolean;
    canMoveDown: boolean;
    moving: boolean;
    onMove: (direction: -1 | 1) => void;
    onScore: (score: number) => Promise<unknown>;
}) => {
    const { t } = useTranslation();
    const { problem, base, canEdit } = useStudio();
    const remove = useDeleteCluster(problem.id);
    const name = t("managementProblems.clusters.name", { index: index + 1 });

    return (
        <li className="hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50 group relative flex items-center gap-3 px-4 py-3">
            <span
                className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-semibold",
                    toneSoft[stateTone(cluster.status)]
                )}
            >
                {index + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {/* wraps so a narrow row moves the sample badge down instead of cutting the name */}
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <Link
                        to={`${base}/${cluster.id}`}
                        className="truncate text-[15px] font-medium outline-none after:absolute after:inset-0"
                    >
                        {name}
                    </Link>
                    {cluster.is_sample && (
                        <span className="eyebrow rounded border px-1.5 py-px text-[10px]">
                            {t("managementProblems.clusters.sample")}
                        </span>
                    )}
                </span>
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                    {testcases === undefined
                        ? "…"
                        : t("managementProblems.clusters.testcases", { count: testcases })}
                </span>
            </span>
            <GeneratorStateBadge state={cluster.status} className="hidden sm:inline-flex" />
            <span className="flex shrink-0 items-center justify-end gap-1 font-mono text-sm tabular-nums">
                {canEdit && !cluster.is_sample ? (
                    <PointsField
                        cluster={cluster}
                        label={t("managementProblems.clusters.pointsOf", { name })}
                        onSave={onScore}
                    />
                ) : (
                    <span className="w-12 px-1 text-right font-semibold">
                        {cluster.awarded_score}
                    </span>
                )}
                <span className="text-muted-foreground">{t("managementProblems.studio.pts")}</span>
            </span>
            {canEdit && (
                <span className="relative z-10 flex shrink-0 items-center">
                    <RegenerateButton problemId={problem.id} cluster={cluster} />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground max-sm:hidden"
                        aria-label={t("managementProblems.clusters.moveUp")}
                        title={t("managementProblems.clusters.moveUp")}
                        disabled={!canMoveUp || moving}
                        onClick={() => onMove(-1)}
                    >
                        <ArrowUp />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground max-sm:hidden"
                        aria-label={t("managementProblems.clusters.moveDown")}
                        title={t("managementProblems.clusters.moveDown")}
                        disabled={!canMoveDown || moving}
                        onClick={() => onMove(1)}
                    >
                        <ArrowDown />
                    </Button>
                    <ConfirmDialog
                        trigger={
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-muted-foreground hover:text-bad"
                                aria-label={t("managementProblems.cluster.delete")}
                                title={t("managementProblems.cluster.delete")}
                            >
                                <Trash2 />
                            </Button>
                        }
                        description={t("managementProblems.clusters.deleteDescription")}
                        confirmLabel={t("common.delete")}
                        onConfirm={() =>
                            remove
                                .mutateAsync(cluster.id)
                                .then(() => toast.success(t("managementProblems.clusters.deleted")))
                        }
                    />
                </span>
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </li>
    );
};

/**
 * The problem's tests at a glance: every cluster with what it is worth, how many testcases it
 * holds and whether they are generated. Order, generation and deletion happen right on the row,
 * so reworking the scoring does not mean opening each cluster.
 */
export const ClustersOverview = () => {
    const { t } = useTranslation();
    const { problem, base, canEdit } = useStudio();
    const { data: clusters, isPending } = useQuery(pollingClusters(problem.id));
    const update = useUpdateCluster(problem.id);
    const counts = useQueries({
        queries: (clusters ?? []).map((cluster) =>
            problemQueries.testcases(problem.id, cluster.id)
        ),
    }).map((result) => result.data?.length);

    /** Swaps two neighbours and normalises every order number to its position. */
    const move = async (index: number, direction: -1 | 1) => {
        const order = [...(clusters ?? [])];
        const target = index + direction;

        [order[index], order[target]] = [order[target], order[index]];

        await Promise.all(
            order.flatMap((cluster, position) =>
                Number(cluster.order_number) === position
                    ? []
                    : [
                          update.mutateAsync({
                              clusterId: cluster.id,
                              awarded_score: cluster.awarded_score,
                              is_sample: cluster.is_sample ?? false,
                              order_number: position,
                          }),
                      ]
            )
        );
    };

    const create = (
        <CreateClusterDialog problemId={problem.id} problemTitle={problem.title} basePath={base} />
    );
    const total = counts.includes(undefined)
        ? undefined
        : counts.reduce<number>((sum, count) => sum + (count ?? 0), 0);

    return (
        <div className="flex flex-col gap-4">
            <StudioHeader
                title={t("managementProblems.views.tests")}
                actions={
                    canEdit &&
                    !!clusters?.length && (
                        <>
                            <GenerateAll problemId={problem.id} clusters={clusters} />
                            {create}
                        </>
                    )
                }
            />
            {isPending && <Skeleton className="h-48 w-full rounded-xl" />}
            {clusters?.length === 0 && (
                <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
                    <Layers className="size-8 opacity-60" />
                    <span className="text-foreground text-base font-medium">
                        {t("managementProblems.studio.noClusters")}
                    </span>
                    <span className="max-w-md text-sm">
                        {t("managementProblems.clusters.empty")}
                    </span>
                    {canEdit && create}
                </div>
            )}
            {clusters && clusters.length > 0 && (
                <>
                    <div className="flex flex-col gap-2 px-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <span className="flex items-baseline gap-2">
                                <span className="eyebrow">
                                    {t("managementProblems.problem.score")}
                                </span>
                                <span className="font-mono text-xl font-semibold tabular-nums">
                                    {problem.score}
                                </span>
                            </span>
                            <span className="text-muted-foreground font-mono text-xs tabular-nums">
                                {t("managementProblems.clusters.count", { count: clusters.length })}
                                {total !== undefined &&
                                    ` · ${t("managementProblems.clusters.testcases", {
                                        count: total,
                                    })}`}
                            </span>
                        </div>
                        <PointsBar clusters={clusters} />
                    </div>
                    <ol className="panel divide-y overflow-hidden">
                        {clusters.map((cluster, index) => (
                            <ClusterRow
                                key={cluster.id.toString()}
                                cluster={cluster}
                                index={index}
                                testcases={counts[index]}
                                canMoveUp={index > 0}
                                canMoveDown={index < clusters.length - 1}
                                moving={update.isPending}
                                onMove={(direction) => void move(index, direction)}
                                onScore={(score) =>
                                    update.mutateAsync({
                                        clusterId: cluster.id,
                                        awarded_score: score,
                                        is_sample: cluster.is_sample ?? false,
                                        order_number: Number(cluster.order_number),
                                    })
                                }
                            />
                        ))}
                    </ol>
                    <p className="text-muted-foreground px-1 text-xs">
                        {t("managementProblems.clusters.hint")}
                        {canEdit && ` ${t("managementProblems.clusters.pointsHint")}`}
                    </p>
                </>
            )}
        </div>
    );
};
