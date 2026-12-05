import type { EvaluationLanguage } from "@kontestis/models";
import {
    Equal,
    FileOutput,
    Gauge,
    type LucideIcon,
    MessagesSquare,
    Scale,
    ShieldCheck,
    Tags,
    Trash2,
} from "lucide-react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useDeleteProblem } from "@/api/problems";
import { CodeEditor } from "@/components/code/CodeEditor";
import { TOOLING_LANGUAGES } from "@/components/code/languages";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Section } from "@/components/common/Section";
import { Button } from "@/components/ui/button";
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CodeFileButton } from "@/features/management/problems/CodeFileButton";
import { LanguageSelect } from "@/features/management/problems/LanguageSelect";
import { NumberField } from "@/features/management/problems/NumberField";
import {
    DEFAULT_CHECKER,
    MEMORY_LIMIT,
    TIME_LIMIT,
    VARIANTS,
} from "@/features/management/problems/problemDraft";
import { useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";
import { TagInput } from "@/features/management/problems/TagInput";
import { cn } from "@/lib/utils";

const variantIcons: Record<(typeof VARIANTS)[number], LucideIcon> = {
    plain: Equal,
    checker: ShieldCheck,
    interactive: MessagesSquare,
    "output-only": FileOutput,
};

/** The program judging a submission, for every variant that is not a plain comparison. */
const EvaluationScript = () => {
    const { t } = useTranslation();
    const { form, canEdit } = useStudio();
    const [language, script] = useWatch({
        control: form.control,
        name: ["evaluation_language", "evaluation_script"],
    });

    return (
        <div className="flex flex-col gap-3 border-t pt-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <FormField
                    control={form.control}
                    name="evaluation_language"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("managementProblems.form.evaluationLanguage")}</FormLabel>
                            <LanguageSelect
                                value={field.value as EvaluationLanguage}
                                onChange={field.onChange}
                                disabled={!canEdit}
                            />
                        </FormItem>
                    )}
                />
                {canEdit && (
                    <div className="flex flex-wrap items-center gap-2">
                        {!script.trim() && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    form.setValue("evaluation_language", "python", {
                                        shouldDirty: true,
                                    });
                                    form.setValue("evaluation_script", DEFAULT_CHECKER, {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                    });
                                }}
                            >
                                {t("managementProblems.form.useCheckerTemplate")}
                            </Button>
                        )}
                        <CodeFileButton
                            onLoad={(code, detected) => {
                                form.setValue("evaluation_script", code, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                });

                                if (detected && TOOLING_LANGUAGES.includes(detected))
                                    form.setValue("evaluation_language", detected, {
                                        shouldDirty: true,
                                    });
                            }}
                        />
                    </div>
                )}
            </div>
            <FormField
                control={form.control}
                name="evaluation_script"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t("managementProblems.form.evaluationScript")}</FormLabel>
                        <CodeEditor
                            value={field.value}
                            onChange={field.onChange}
                            language={language as EvaluationLanguage}
                            readOnly={!canEdit}
                            minHeight="240px"
                            maxHeight="560px"
                        />
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
    );
};

const DangerZone = () => {
    const { t } = useTranslation();
    const { problem, contest, leave } = useStudio();
    const remove = useDeleteProblem();

    return (
        <section className="border-bad/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">
                    {t("managementProblems.problem.delete")}
                </span>
                <span className="text-muted-foreground text-sm">
                    {t("managementProblems.problem.deleteHint")}
                </span>
            </div>
            <ConfirmDialog
                trigger={
                    <Button type="button" variant="outline" size="sm" className="text-bad">
                        <Trash2 />
                        {t("managementProblems.problem.delete")}
                    </Button>
                }
                description={t("managementProblems.list.deleteDescription", {
                    title: problem.title,
                })}
                confirmLabel={t("common.delete")}
                onConfirm={() =>
                    remove.mutateAsync(problem.id).then(() => {
                        toast.success(t("managementProblems.list.deleted"));
                        leave(`/management/${contest.id}/problems`);
                    })
                }
            />
        </section>
    );
};

/**
 * Everything about how the problem is judged, in three quiet groups — limits, tags and the
 * evaluation method — instead of one long form. Part of the problem's draft.
 */
export const SetupView = () => {
    const { t } = useTranslation();
    const { form, draft, canEdit } = useStudio();
    const variant = useWatch({ control: form.control, name: "evaluation_variant" });

    return (
        <div className="flex flex-col gap-5">
            <StudioHeader
                title={t("managementProblems.views.setup")}
                actions={
                    canEdit && (
                        <SaveActions
                            document={draft}
                            saving={draft.saving}
                            onDiscard={draft.discard}
                        />
                    )
                }
            />
            <div className="grid gap-5 xl:grid-cols-2">
                <Section
                    title={t("managementProblems.form.limits")}
                    icon={Gauge}
                    contentClassName="grid grid-cols-2 gap-4"
                >
                    <NumberField
                        control={form.control}
                        name="time_limit_millis"
                        label={t("managementProblems.form.timeLimit")}
                        unit="ms"
                        min={TIME_LIMIT.min}
                        max={TIME_LIMIT.max}
                        disabled={!canEdit}
                    />
                    <NumberField
                        control={form.control}
                        name="memory_limit_megabytes"
                        label={t("managementProblems.form.memoryLimit")}
                        unit="MiB"
                        min={MEMORY_LIMIT.min}
                        max={MEMORY_LIMIT.max}
                        disabled={!canEdit}
                    />
                    <p className="text-muted-foreground col-span-2 text-xs">
                        {t("managementProblems.form.limitsHint")}
                    </p>
                </Section>
                <Section title={t("managementProblems.form.tags")} icon={Tags}>
                    <FormField
                        control={form.control}
                        name="tags"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="sr-only">
                                    {t("managementProblems.form.tags")}
                                </FormLabel>
                                <TagInput
                                    value={field.value}
                                    onChange={field.onChange}
                                    disabled={!canEdit}
                                    placeholder={t("managementProblems.form.tagsPlaceholder")}
                                />
                                <FormDescription>
                                    {t("managementProblems.form.tagsHint")}
                                </FormDescription>
                            </FormItem>
                        )}
                    />
                </Section>
            </div>
            <Section
                title={t("managementProblems.form.evaluation")}
                icon={Scale}
                contentClassName="flex flex-col gap-4"
            >
                <FormField
                    control={form.control}
                    name="evaluation_variant"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="sr-only">
                                {t("managementProblems.form.evaluationVariant")}
                            </FormLabel>
                            <FormControl>
                                <RadioGroup
                                    value={field.value}
                                    onValueChange={field.onChange}
                                    disabled={!canEdit}
                                    className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-4"
                                >
                                    {VARIANTS.map((option) => {
                                        const Icon = variantIcons[option];

                                        return (
                                            <label
                                                key={option}
                                                htmlFor={`variant-${option}`}
                                                className={cn(
                                                    "hover:bg-muted/50 flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors",
                                                    field.value === option &&
                                                        "border-primary/50 bg-accent/50"
                                                )}
                                            >
                                                <RadioGroupItem
                                                    id={`variant-${option}`}
                                                    value={option}
                                                    className="mt-0.5"
                                                />
                                                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                                    <span className="flex items-center gap-1.5 text-sm font-medium">
                                                        {t(`evaluationVariants.${option}`)}
                                                        <Icon className="text-muted-foreground size-3.5" />
                                                    </span>
                                                    <span className="text-muted-foreground text-xs">
                                                        {t(
                                                            `managementProblems.form.variantHints.${option}`
                                                        )}
                                                    </span>
                                                </span>
                                            </label>
                                        );
                                    })}
                                </RadioGroup>
                            </FormControl>
                        </FormItem>
                    )}
                />
                {variant !== "plain" && <EvaluationScript />}
            </Section>
            {canEdit && <DangerZone />}
        </div>
    );
};
