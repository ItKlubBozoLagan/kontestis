import { zodResolver } from "@hookform/resolvers/zod";
import type { Cluster, Generator, Testcase } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import {
    Award,
    ChevronRight,
    Eraser,
    FileText,
    FileUp,
    Plus,
    RefreshCw,
    Sparkles,
    Trash2,
    Wand2,
} from "lucide-react";
import { useMemo } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { z } from "zod";

import {
    problemQueries,
    useClusterCache,
    useDeleteCluster,
    useDeleteTestcase,
    useUpdateCluster,
} from "@/api/problems";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Section } from "@/components/common/Section";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import { CreateTestcaseDialog } from "@/features/management/clusters/CreateTestcaseDialog";
import { RegenerateButton } from "@/features/management/clusters/RegenerateButton";
import {
    GenerationError,
    GeneratorStateBadge,
    GeneratorStateIcon,
} from "@/features/management/problems/GeneratorStateBadge";
import { NumberField } from "@/features/management/problems/NumberField";
import { boundedInt, validationMessages } from "@/features/management/problems/problemDraft";
import { isErrorState, stateTone, toneText } from "@/features/management/problems/readiness";
import { submitForm, usePageDocument, useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";
import { viewPath } from "@/features/management/problems/studioPaths";
import { cn } from "@/lib/utils";

const MAX_SCORE = 1_000_000;

const settingsSchema = (t: TFunction) => {
    const messages = validationMessages(t);

    return z.object({
        awarded_score: boundedInt(t, 0, MAX_SCORE),
        order_number: z.number(messages.required).int(messages.integer).min(0, messages.min(0)),
        is_sample: z.boolean(),
    });
};

type Settings = z.infer<ReturnType<typeof settingsSchema>>;

const ClusterSettings = ({ form }: { form: UseFormReturn<Settings> }) => {
    const { t } = useTranslation();
    const { canEdit } = useStudio();
    const isSample = useWatch({ control: form.control, name: "is_sample" });

    return (
        <Section
            title={t("managementProblems.cluster.scoring")}
            icon={Award}
            contentClassName="flex flex-col gap-4"
        >
            <div className="grid grid-cols-2 gap-4">
                <NumberField
                    control={form.control}
                    name="awarded_score"
                    label={t("managementProblems.cluster.score")}
                    unit={t("managementProblems.studio.pts")}
                    min={0}
                    disabled={!canEdit || isSample}
                />
                <NumberField
                    control={form.control}
                    name="order_number"
                    label={t("managementProblems.cluster.order")}
                    min={0}
                    disabled={!canEdit}
                />
            </div>
            <FormField
                control={form.control}
                name="is_sample"
                render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
                        <div className="flex min-w-0 flex-col gap-0.5">
                            <FormLabel>{t("managementProblems.cluster.sample")}</FormLabel>
                            <FormDescription className="text-xs">
                                {t("managementProblems.clusters.dialog.sampleHint")}
                            </FormDescription>
                        </div>
                        <FormControl>
                            <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                            />
                        </FormControl>
                    </FormItem>
                )}
            />
            <p className="text-muted-foreground text-xs">
                {t("managementProblems.cluster.orderHint")}
            </p>
        </Section>
    );
};

const ClusterGeneration = ({ cluster }: { cluster: Cluster }) => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const cache = useClusterCache(problem.id, cluster.id);
    const state = isErrorState(cluster.status)
        ? "error"
        : cluster.status === "ready" || cluster.status === "pending"
        ? cluster.status
        : "not-ready";

    return (
        <Section
            title={t("managementProblems.cluster.generation")}
            icon={RefreshCw}
            contentClassName="flex flex-col gap-3"
        >
            <p className={cn("text-sm font-medium", toneText[stateTone(cluster.status)])}>
                {t(`managementProblems.cluster.stateHints.${state}`)}
            </p>
            {cluster.error && <GenerationError error={cluster.error} />}
            <p className="text-muted-foreground text-sm">
                {t("managementProblems.cluster.generationHint")}
            </p>
            {canEdit && (
                <div className="flex flex-wrap gap-2">
                    <RegenerateButton problemId={problem.id} cluster={cluster} labelled />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={cache.isPending}
                        onClick={() =>
                            cache.mutate("drop", {
                                onSuccess: () =>
                                    toast.success(t("managementProblems.cluster.dropped")),
                            })
                        }
                    >
                        <Eraser />
                        {t("managementProblems.cluster.dropCache")}
                    </Button>
                </div>
            )}
        </Section>
    );
};

/** Where a testcase's input and expected output come from, and whether they are there yet. */
const TestcaseSources = ({
    testcase,
    generators,
}: {
    testcase: Testcase;
    generators: Generator[] | undefined;
}) => {
    const { t } = useTranslation();
    const generator = generators?.find((it) => it.id === testcase.generator_id);
    const missing = "text-partial";

    return (
        <span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            {testcase.input_type === "generator" ? (
                <span
                    className={cn(
                        "flex min-w-0 items-center gap-1",
                        generators && !generator && "text-bad"
                    )}
                >
                    <Wand2 className="size-3.5 shrink-0" />
                    <span className="truncate">
                        {generator?.name ??
                            (generators ? t("managementProblems.testcase.unknownGenerator") : "…")}
                    </span>
                    <span className="max-w-24 truncate font-mono">
                        ({testcase.generator_input})
                    </span>
                </span>
            ) : (
                <span className={cn("flex items-center gap-1", !testcase.input_file && missing)}>
                    <FileUp className="size-3.5 shrink-0" />
                    {testcase.input_file
                        ? t("managementProblems.testcases.uploadedInput")
                        : t("managementProblems.testcases.missingInput")}
                </span>
            )}
            <span aria-hidden>→</span>
            {testcase.output_type === "auto" ? (
                <span className="flex items-center gap-1">
                    <Sparkles className="size-3.5 shrink-0" />
                    {t("managementProblems.testcases.solutionOutput")}
                </span>
            ) : (
                <span className={cn("flex items-center gap-1", !testcase.output_file && missing)}>
                    <FileUp className="size-3.5 shrink-0" />
                    {testcase.output_file
                        ? t("managementProblems.testcases.uploadedOutput")
                        : t("managementProblems.testcases.missingOutput")}
                </span>
            )}
        </span>
    );
};

const TestcaseRow = ({
    testcase,
    index,
    generators,
    clusterPath,
}: {
    testcase: Testcase;
    index: number;
    generators: Generator[] | undefined;
    clusterPath: string;
}) => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const remove = useDeleteTestcase(problem.id, testcase.cluster_id);

    return (
        <li className="hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50 group relative flex items-center gap-3 px-4 py-2.5">
            <GeneratorStateIcon state={testcase.status} />
            <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-0.5 sm:flex-row sm:items-center">
                <Link
                    to={`${clusterPath}/${testcase.id}`}
                    className="shrink-0 text-sm font-medium outline-none after:absolute after:inset-0 sm:w-28"
                >
                    {t("managementProblems.testcases.name", { index: index + 1 })}
                </Link>
                <TestcaseSources testcase={testcase} generators={generators} />
            </span>
            {canEdit && (
                <ConfirmDialog
                    trigger={
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-bad relative z-10"
                            aria-label={t("managementProblems.testcase.delete")}
                            title={t("managementProblems.testcase.delete")}
                        >
                            <Trash2 />
                        </Button>
                    }
                    confirmLabel={t("common.delete")}
                    onConfirm={() =>
                        remove
                            .mutateAsync(testcase.id)
                            .then(() => toast.success(t("managementProblems.testcases.deleted")))
                    }
                />
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </li>
    );
};

const Testcases = ({ cluster, clusterPath }: { cluster: Cluster; clusterPath: string }) => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const { data } = useSuspenseQuery({
        ...problemQueries.testcases(problem.id, cluster.id),
        refetchInterval: cluster.status === "pending" ? 2000 : false,
    });
    const { data: generators } = useQuery(problemQueries.generators(problem.id));
    // snowflakes are ordered by creation time, which is the order testcases are numbered in
    const testcases = useMemo(() => [...data].sort((a, b) => (a.id < b.id ? -1 : 1)), [data]);

    const create = (trigger: "header" | "empty") => (
        <CreateTestcaseDialog
            problemId={problem.id}
            clusterId={cluster.id}
            nextIndex={testcases.length + 1}
            basePath={clusterPath}
            trigger={
                <Button size="sm" variant={trigger === "header" ? "outline" : "default"}>
                    <Plus />
                    {t("managementProblems.testcases.create")}
                </Button>
            }
        />
    );

    return (
        <section className="flex flex-col gap-2">
            <div className="flex min-h-8 items-center justify-between gap-2 px-1">
                <h3 className="eyebrow">
                    {t("managementProblems.testcases.title")}
                    <span className="ml-1.5 opacity-70">{testcases.length}</span>
                </h3>
                {canEdit && testcases.length > 0 && create("header")}
            </div>
            {testcases.length === 0 ? (
                <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
                    <FileText className="size-8 opacity-60" />
                    <span className="text-foreground text-base font-medium">
                        {t("managementProblems.testcases.empty")}
                    </span>
                    <span className="max-w-md text-sm">
                        {t("managementProblems.testcases.emptyHint")}
                    </span>
                    {canEdit && create("empty")}
                </div>
            ) : (
                <ol className="panel divide-y overflow-hidden">
                    {testcases.map((testcase, index) => (
                        <TestcaseRow
                            key={testcase.id.toString()}
                            testcase={testcase}
                            index={index}
                            generators={generators}
                            clusterPath={clusterPath}
                        />
                    ))}
                </ol>
            )}
        </section>
    );
};

const ClusterEditor = ({ cluster }: { cluster: Cluster }) => {
    const { t } = useTranslation();
    const { problem, base, canEdit, leave } = useStudio();
    const { data: clusters = [] } = useQuery(pollingClusters(problem.id));
    const update = useUpdateCluster(problem.id);
    const remove = useDeleteCluster(problem.id);
    const schema = useMemo(() => settingsSchema(t), [t]);
    const form = useForm<Settings>({
        resolver: zodResolver(schema),
        // follows the server (the overview reorders clusters) without wiping what is being typed
        values: {
            awarded_score: cluster.awarded_score,
            order_number: Number(cluster.order_number),
            is_sample: cluster.is_sample ?? false,
        },
        resetOptions: { keepDirtyValues: true },
    });
    const index = Math.max(
        0,
        clusters.findIndex((it) => it.id === cluster.id)
    );
    const testsPath = viewPath(base, "tests");

    const save = () =>
        submitForm(form, async (values) => {
            // a sample cluster is shown to contestants and is worth nothing
            const saved = { ...values, awarded_score: values.is_sample ? 0 : values.awarded_score };

            await update.mutateAsync({ clusterId: cluster.id, ...saved });
            form.reset(saved);
            toast.success(t("managementProblems.cluster.saved"));
        });
    const document = { dirty: form.formState.isDirty, save };

    usePageDocument(document);

    return (
        <div className="flex flex-col gap-5">
            <StudioHeader
                crumbs={[{ label: t("managementProblems.views.tests"), to: testsPath }]}
                title={t("managementProblems.clusters.name", { index: index + 1 })}
                status={
                    <>
                        <GeneratorStateBadge state={cluster.status} />
                        {cluster.is_sample && (
                            <span className="eyebrow rounded-full border px-2 py-1 text-[10px] leading-none">
                                {t("managementProblems.clusters.sample")}
                            </span>
                        )}
                    </>
                }
                actions={
                    canEdit && (
                        <>
                            <SaveActions
                                document={document}
                                saving={form.formState.isSubmitting}
                                onDiscard={() => form.reset()}
                            />
                            <ConfirmDialog
                                trigger={
                                    <Button
                                        variant="outline"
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
                                    remove.mutateAsync(cluster.id).then(() => {
                                        toast.success(t("managementProblems.clusters.deleted"));
                                        leave(testsPath);
                                    })
                                }
                            />
                        </>
                    )
                }
            />
            <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
                <Form {...form}>
                    <ClusterSettings form={form} />
                </Form>
                <ClusterGeneration cluster={cluster} />
            </div>
            <Testcases cluster={cluster} clusterPath={`${base}/${cluster.id}`} />
        </div>
    );
};

/**
 * One cluster: what it is worth, whether its tests are generated, and the testcases themselves
 * with where each one's input and expected output come from — the three things an author
 * checks before trusting a subtask.
 */
export const ClusterPage = () => {
    const { problem } = useStudio();
    const { clusterId = "0" } = useParams<{ clusterId: string }>();
    const { data: cluster } = useSuspenseQuery({
        ...problemQueries.cluster(problem.id, clusterId),
        refetchInterval: (query) => (query.state.data?.status === "pending" ? 1500 : 10_000),
    });

    // keyed: another cluster is another form
    return <ClusterEditor key={cluster.id.toString()} cluster={cluster} />;
};
