import { zodResolver } from "@hookform/resolvers/zod";
import type { Testcase } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, type LucideIcon, Route, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { problemQueries, useDeleteTestcase, useUpdateTestcase } from "@/api/problems";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Section } from "@/components/common/Section";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import {
    GenerationError,
    GeneratorStateBadge,
} from "@/features/management/problems/GeneratorStateBadge";
import { submitForm, usePageDocument, useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";
import { viewPath } from "@/features/management/problems/studioPaths";
import { TestcaseFileCard } from "@/features/management/testcases/TestcaseFileCard";
import {
    sourceSchema,
    type TestcaseSource,
    TestcaseSourceFields,
} from "@/features/management/testcases/TestcaseSourceFields";
import { useHotkeys } from "@/hooks/useHotkeys";

const Step = ({ to, label, icon: Icon }: { to?: string; label: string; icon: LucideIcon }) =>
    to ? (
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" asChild>
            <Link to={to} aria-label={label} title={label}>
                <Icon />
            </Link>
        </Button>
    ) : (
        <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={label}
            disabled
        >
            <Icon />
        </Button>
    );

/**
 * "‹ 3 / 10 ›": checking a cluster's tests means walking through them one after another, so
 * the two steps are also on K and J.
 */
const Pager = ({
    testcases,
    position,
    clusterPath,
}: {
    testcases: Testcase[];
    position: number;
    clusterPath: string;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const path = (testcase: Testcase | undefined) => testcase && `${clusterPath}/${testcase.id}`;
    const previous = position === -1 ? undefined : path(testcases[position - 1]);
    const next = position === -1 ? undefined : path(testcases[position + 1]);

    useHotkeys({
        k: () => previous && navigate(previous),
        j: () => next && navigate(next),
    });

    if (position === -1 || testcases.length < 2) return null;

    return (
        <div className="flex items-center">
            <Step
                to={previous}
                label={`${t("managementProblems.testcase.previous")} (K)`}
                icon={ChevronLeft}
            />
            <span className="text-muted-foreground px-1 font-mono text-xs tabular-nums">
                {position + 1} / {testcases.length}
            </span>
            <Step
                to={next}
                label={`${t("managementProblems.testcase.next")} (J)`}
                icon={ChevronRight}
            />
        </div>
    );
};

const sourceOf = (testcase: Testcase): TestcaseSource => ({
    input_type: testcase.input_type,
    output_type: testcase.output_type,
    generator_id: testcase.generator_id?.toString() ?? "",
    generator_input: testcase.generator_input ?? "",
});

const TestcaseEditor = ({ testcase }: { testcase: Testcase }) => {
    const { t } = useTranslation();
    const { problem, base, canEdit, leave } = useStudio();
    const { data: clusters = [] } = useQuery(pollingClusters(problem.id));
    const { data: siblings = [] } = useQuery(
        problemQueries.testcases(problem.id, testcase.cluster_id)
    );
    const { data: generators } = useQuery(problemQueries.generators(problem.id));
    const update = useUpdateTestcase(problem.id, testcase.cluster_id);
    const remove = useDeleteTestcase(problem.id, testcase.cluster_id);
    const schema = useMemo(() => sourceSchema(t, { requireInput: false }), [t]);
    const form = useForm<TestcaseSource>({
        resolver: zodResolver(schema),
        // follows the server (generation changes the testcase) without wiping what is typed
        values: sourceOf(testcase),
        resetOptions: { keepDirtyValues: true },
    });

    // snowflakes are ordered by creation time, which is the order testcases are numbered in
    const ordered = useMemo(() => [...siblings].sort((a, b) => (a.id < b.id ? -1 : 1)), [siblings]);
    const position = ordered.findIndex((it) => it.id === testcase.id);
    const clusterIndex = Math.max(
        0,
        clusters.findIndex((it) => it.id === testcase.cluster_id)
    );
    const clusterPath = `${base}/${testcase.cluster_id}`;

    const save = () =>
        submitForm(form, async (values) => {
            await update.mutateAsync({
                testcaseId: testcase.id,
                input_type: values.input_type,
                output_type: values.output_type,
                ...(values.input_type === "generator" && {
                    generator_id: values.generator_id,
                    generator_input: values.generator_input,
                }),
            });
            form.reset(values);
            toast.success(t("managementProblems.testcase.saved"));
        });
    const document = { dirty: form.formState.isDirty, save };

    usePageDocument(document);

    return (
        <div className="flex flex-col gap-5">
            <StudioHeader
                crumbs={[
                    { label: t("managementProblems.views.tests"), to: viewPath(base, "tests") },
                    {
                        label: t("managementProblems.clusters.name", { index: clusterIndex + 1 }),
                        to: clusterPath,
                    },
                ]}
                title={t("managementProblems.testcases.name", { index: Math.max(0, position) + 1 })}
                status={<GeneratorStateBadge state={testcase.status} />}
                actions={
                    <>
                        <Pager testcases={ordered} position={position} clusterPath={clusterPath} />
                        {canEdit && (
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
                                            aria-label={t("managementProblems.testcase.delete")}
                                            title={t("managementProblems.testcase.delete")}
                                        >
                                            <Trash2 />
                                        </Button>
                                    }
                                    description={t(
                                        "managementProblems.testcases.deleteDescription"
                                    )}
                                    confirmLabel={t("common.delete")}
                                    onConfirm={() =>
                                        remove.mutateAsync(testcase.id).then(() => {
                                            toast.success(
                                                t("managementProblems.testcases.deleted")
                                            );
                                            leave(clusterPath);
                                        })
                                    }
                                />
                            </>
                        )}
                    </>
                }
            />
            {testcase.error && <GenerationError error={testcase.error} />}
            <Section
                title={t("managementProblems.testcase.settings")}
                icon={Route}
                contentClassName="flex flex-col gap-3"
            >
                <Form {...form}>
                    <TestcaseSourceFields form={form} generators={generators} disabled={!canEdit} />
                </Form>
                {form.formState.isDirty && (
                    <p className="text-partial text-xs">
                        {t("managementProblems.testcase.unsavedSource")}
                    </p>
                )}
            </Section>
            <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
                <TestcaseFileCard testcase={testcase} type="input" />
                <TestcaseFileCard testcase={testcase} type="output" />
            </div>
        </div>
    );
};

/**
 * One testcase: where its input and expected output come from, and the two files themselves
 * side by side, the way they are compared when something about a test looks wrong.
 */
export const TestcasePage = () => {
    const { problem } = useStudio();
    const { clusterId = "0", testcaseId = "0" } = useParams<{
        clusterId: string;
        testcaseId: string;
    }>();
    const { data: clusters } = useQuery(pollingClusters(problem.id));
    // generation is started on the cluster, so its state says when this testcase may change
    const generating = clusters?.some(
        (cluster) => cluster.id.toString() === clusterId && cluster.status === "pending"
    );
    const { data: testcase } = useSuspenseQuery({
        ...problemQueries.testcase(problem.id, clusterId, testcaseId),
        refetchInterval: (query) =>
            generating || query.state.data?.status === "pending" ? 1500 : false,
    });

    // keyed: another testcase is another form
    return <TestcaseEditor key={testcase.id.toString()} testcase={testcase} />;
};
