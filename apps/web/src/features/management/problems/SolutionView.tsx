import type { EvaluationLanguage } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { CodeEditor } from "@/components/code/CodeEditor";
import { FormField, FormItem, FormLabel } from "@/components/ui/form";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import { GenerateAll } from "@/features/management/clusters/GenerateAll";
import { CodeFileButton } from "@/features/management/problems/CodeFileButton";
import { LanguageSelect } from "@/features/management/problems/LanguageSelect";
import { SOLUTION_LANGUAGES } from "@/features/management/problems/problemDraft";
import { useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";
import { useFillHeight, useMediaQuery, WIDE } from "@/features/management/shared/viewport";

/**
 * The reference solution, given the whole window as its editor. It is what produces the
 * expected output of every "auto" testcase, so the step that follows a change — generating the
 * clusters again — sits right next to saving it.
 */
export const SolutionView = () => {
    const { t } = useTranslation();
    const { form, draft, canEdit, problem } = useStudio();
    const language = useWatch({ control: form.control, name: "solution_language" });
    const { data: clusters = [] } = useQuery(pollingClusters(problem.id));
    // on a desktop the editor ends where the window does (less the panel's border) and scrolls
    const editor = useFillHeight<HTMLDivElement>(useMediaQuery(WIDE), 320);
    const height = editor.height === undefined ? undefined : `${editor.height - 1}px`;

    return (
        <div className="flex flex-col gap-4">
            <StudioHeader
                title={t("managementProblems.views.solution")}
                actions={
                    canEdit && (
                        <>
                            {clusters.length > 0 && (
                                <GenerateAll
                                    problemId={problem.id}
                                    clusters={clusters}
                                    everything
                                    disabledReason={
                                        draft.dirty
                                            ? t("managementProblems.cluster.saveFirst")
                                            : undefined
                                    }
                                />
                            )}
                            <SaveActions
                                document={draft}
                                saving={draft.saving}
                                onDiscard={draft.discard}
                            />
                        </>
                    )
                }
            />
            <section className="panel flex flex-col overflow-hidden">
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b px-4 py-3">
                    <FormField
                        control={form.control}
                        name="solution_language"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="eyebrow">
                                    {t("managementProblems.form.solutionLanguage")}
                                </FormLabel>
                                <LanguageSelect
                                    value={field.value as EvaluationLanguage}
                                    onChange={field.onChange}
                                    languages={SOLUTION_LANGUAGES}
                                    disabled={!canEdit}
                                />
                            </FormItem>
                        )}
                    />
                    <p className="text-muted-foreground min-w-48 flex-1 text-xs text-pretty lg:max-w-xl">
                        {t("managementProblems.form.solutionHint")}
                    </p>
                    {canEdit && (
                        <CodeFileButton
                            onLoad={(code, detected) => {
                                form.setValue("solution_code", code, { shouldDirty: true });

                                if (detected && SOLUTION_LANGUAGES.includes(detected))
                                    form.setValue("solution_language", detected, {
                                        shouldDirty: true,
                                    });
                            }}
                        />
                    )}
                </div>
                <div ref={editor.ref}>
                    <FormField
                        control={form.control}
                        name="solution_code"
                        render={({ field }) => (
                            <FormItem className="gap-0">
                                <FormLabel className="sr-only">
                                    {t("managementProblems.form.solutionCode")}
                                </FormLabel>
                                <CodeEditor
                                    value={field.value}
                                    onChange={field.onChange}
                                    language={language as EvaluationLanguage}
                                    readOnly={!canEdit}
                                    minHeight={height ?? "420px"}
                                    maxHeight={height ?? "70svh"}
                                    placeholder={t("managementProblems.form.solutionPlaceholder")}
                                    className="rounded-none border-0"
                                />
                            </FormItem>
                        )}
                    />
                </div>
            </section>
        </div>
    );
};
