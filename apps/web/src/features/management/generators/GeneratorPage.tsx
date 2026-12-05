import type { Generator } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, Trash2 } from "lucide-react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { problemQueries, useDeleteGenerator, useUpdateGenerator } from "@/api/problems";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { GenerateAll } from "@/features/management/clusters/GenerateAll";
import { RegenerateButton } from "@/features/management/clusters/RegenerateButton";
import {
    GeneratorFields,
    generatorToDraft,
    useGeneratorForm,
} from "@/features/management/generators/GeneratorForm";
import { type GeneratorUse, useGeneratorUsage } from "@/features/management/generators/usage";
import { GeneratorStateIcon } from "@/features/management/problems/GeneratorStateBadge";
import { submitForm, usePageDocument, useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";

/** "1, 2, 3, … +7": the generator inputs of a cluster's testcases, as far as they fit. */
const inputsOf = (use: GeneratorUse) => {
    const SHOWN = 6;
    // testcases created in one batch don't come back in input order; "1, 2, 10" reads best
    const inputs = use.testcases
        .map((testcase) => testcase.generator_input ?? "")
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const rest = inputs.length - SHOWN;

    return `${inputs.slice(0, SHOWN).join(", ")}${rest > 0 ? `, … +${rest}` : ""}`;
};

/** The clusters this generator feeds: what has to be generated again after it changes. */
const Users = ({ uses, dirty }: { uses: GeneratorUse[] | undefined; dirty: boolean }) => {
    const { t } = useTranslation();
    const { problem, base, canEdit } = useStudio();

    return (
        <section className="flex flex-col gap-2">
            <div className="flex min-h-8 items-center justify-between gap-2 px-1">
                <h3 className="eyebrow">{t("managementProblems.generators.usedBy")}</h3>
                {canEdit && uses && uses.length > 1 && (
                    <GenerateAll
                        problemId={problem.id}
                        clusters={uses.map((use) => use.cluster)}
                        everything
                        disabledReason={
                            dirty ? t("managementProblems.cluster.saveFirst") : undefined
                        }
                    />
                )}
            </div>
            {!uses && <Skeleton className="h-14 w-full rounded-xl" />}
            {uses?.length === 0 && (
                <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
                    {t("managementProblems.generators.unusedHint")}
                </p>
            )}
            {uses && uses.length > 0 && (
                <>
                    <ol className="panel divide-y overflow-hidden">
                        {uses.map((use) => (
                            <li
                                key={use.cluster.id.toString()}
                                className="hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50 group relative flex items-center gap-3 px-4 py-2.5"
                            >
                                <GeneratorStateIcon state={use.cluster.status} />
                                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <Link
                                        to={`${base}/${use.cluster.id}`}
                                        className="truncate text-sm font-medium outline-none after:absolute after:inset-0"
                                    >
                                        {t("managementProblems.clusters.name", {
                                            index: use.index + 1,
                                        })}
                                    </Link>
                                    <span className="text-muted-foreground truncate font-mono text-xs">
                                        {t("managementProblems.clusters.testcases", {
                                            count: use.testcases.length,
                                        })}
                                        {" · "}
                                        {inputsOf(use)}
                                    </span>
                                </span>
                                {canEdit && (
                                    <RegenerateButton
                                        problemId={problem.id}
                                        cluster={use.cluster}
                                        className="relative z-10"
                                    />
                                )}
                                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                            </li>
                        ))}
                    </ol>
                    <p className="text-muted-foreground px-1 text-xs">
                        {t("managementProblems.generators.regenerateHint")}
                    </p>
                </>
            )}
        </section>
    );
};

const GeneratorEditor = ({ generator }: { generator: Generator }) => {
    const { t } = useTranslation();
    const { problem, base, canEdit, leave } = useStudio();
    const update = useUpdateGenerator(problem.id, generator.id);
    const remove = useDeleteGenerator(problem.id);
    const usage = useGeneratorUsage(problem.id);
    const form = useGeneratorForm(generatorToDraft(generator));
    const name = useWatch({ control: form.control, name: "name" });
    const generatorsPath = `${base}/generators`;

    const save = () =>
        submitForm(form, async (values) => {
            await update.mutateAsync(values);
            form.reset(values);
            toast.success(t("managementProblems.generators.saved"));
        });
    const document = { dirty: form.formState.isDirty, save };

    usePageDocument(document);

    return (
        <div className="flex flex-col gap-5">
            <StudioHeader
                crumbs={[{ label: t("managementProblems.generators.title"), to: generatorsPath }]}
                title={name.trim() || generator.name}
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
                                        aria-label={t("managementProblems.generators.delete")}
                                        title={t("managementProblems.generators.delete")}
                                    >
                                        <Trash2 />
                                    </Button>
                                }
                                description={t("managementProblems.generators.deleteDescription")}
                                confirmLabel={t("common.delete")}
                                onConfirm={() =>
                                    remove.mutateAsync(generator.id).then(() => {
                                        toast.success(t("managementProblems.generators.deleted"));
                                        leave(generatorsPath);
                                    })
                                }
                            />
                        </>
                    )
                }
            />
            <Form {...form}>
                <section className="panel flex flex-col overflow-hidden">
                    <GeneratorFields
                        form={form}
                        disabled={!canEdit}
                        flush
                        minHeight="360px"
                        maxHeight="calc(100svh - 24rem)"
                    />
                </section>
            </Form>
            <Users
                uses={usage.loading ? undefined : usage.usesOf(generator.id)}
                dirty={form.formState.isDirty}
            />
        </div>
    );
};

/**
 * One generator: its source in a full editor and, below it, the clusters whose testcases it
 * produces — so the edit, the save and the regeneration it calls for happen on one page.
 */
export const GeneratorPage = () => {
    const { problem } = useStudio();
    const { generatorId = "0" } = useParams<{ generatorId: string }>();
    const { data: generator } = useSuspenseQuery(problemQueries.generator(problem.id, generatorId));

    // keyed: another generator is another form
    return <GeneratorEditor key={generator.id.toString()} generator={generator} />;
};
