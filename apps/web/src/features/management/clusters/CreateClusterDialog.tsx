import { zodResolver } from "@hookform/resolvers/zod";
import type { Generator } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Plus } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";

import { problemQueries, useCreateCluster } from "@/api/problems";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { NumberField } from "@/features/management/problems/NumberField";
import { boundedInt, validationMessages } from "@/features/management/problems/problemDraft";

const MAX_SCORE = 1_000_000;
const MAX_TESTS = 100;

const clusterSchema = (t: TFunction) =>
    z
        .object({
            awarded_score: boundedInt(t, 0, MAX_SCORE),
            is_sample: z.boolean(),
            use_generator: z.boolean(),
            generator_id: z.string(),
            test_count: boundedInt(t, 1, MAX_TESTS),
        })
        .refine((values) => !values.use_generator || values.generator_id.length > 0, {
            path: ["generator_id"],
            message: validationMessages(t).required,
        });

type Values = z.infer<ReturnType<typeof clusterSchema>>;

const defaults: Values = {
    awarded_score: 10,
    is_sample: false,
    use_generator: false,
    generator_id: "",
    test_count: 10,
};

/** A labelled on/off row: the dialog's two yes-or-no questions read the same way. */
const ToggleRow = ({
    form,
    name,
    label,
    hint,
}: {
    form: UseFormReturn<Values>;
    name: "is_sample" | "use_generator";
    label: string;
    hint: string;
}) => (
    <FormField
        control={form.control}
        name={name}
        render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                    <FormLabel>{label}</FormLabel>
                    <FormDescription className="text-xs">{hint}</FormDescription>
                </div>
                <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
            </FormItem>
        )}
    />
);

const GeneratorSetup = ({
    form,
    generators,
}: {
    form: UseFormReturn<Values>;
    generators: Generator[];
}) => {
    const { t } = useTranslation();
    const testCount = useWatch({ control: form.control, name: "test_count" });

    return (
        <div className="bg-muted/40 flex flex-col gap-4 rounded-lg border p-3">
            <FormField
                control={form.control}
                name="generator_id"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t("managementProblems.clusters.dialog.generator")}</FormLabel>
                        {generators.length === 0 ? (
                            <p className="text-partial text-sm">
                                {t("managementProblems.clusters.dialog.noGenerators")}
                            </p>
                        ) : (
                            <Select value={field.value} onValueChange={field.onChange}>
                                <FormControl>
                                    <SelectTrigger className="bg-card w-full">
                                        <SelectValue
                                            placeholder={t(
                                                "managementProblems.clusters.dialog.selectGenerator"
                                            )}
                                        />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {generators.map((generator) => (
                                        <SelectItem
                                            key={generator.id.toString()}
                                            value={generator.id.toString()}
                                        >
                                            {generator.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <FormMessage />
                    </FormItem>
                )}
            />
            <NumberField
                control={form.control}
                name="test_count"
                label={t("managementProblems.clusters.dialog.testCount")}
                min={1}
                max={MAX_TESTS}
                description={
                    !Number.isNaN(testCount) &&
                    testCount > 0 &&
                    t("managementProblems.clusters.dialog.preview", { count: testCount })
                }
            />
        </div>
    );
};

/**
 * Adds a cluster and, optionally, fills it from a generator in the same step — the common way
 * to build a subtask ("ten tests from `gen-small`").
 */
export const CreateClusterDialog = ({
    problemId,
    problemTitle,
    basePath,
    trigger,
}: {
    problemId: bigint;
    problemTitle: string;
    /** The problem's studio root: with it, the success toast offers to open the new cluster. */
    basePath?: string;
    /** Custom trigger element (defaults to a small "New …" button). */
    trigger?: ReactNode;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const create = useCreateCluster(problemId);
    const { data: generators = [] } = useQuery({
        ...problemQueries.generators(problemId),
        enabled: open,
    });
    const schema = useMemo(() => clusterSchema(t), [t]);
    const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });
    const [isSample, useGenerator] = useWatch({
        control: form.control,
        name: ["is_sample", "use_generator"],
    });

    const submit = form.handleSubmit((values) =>
        create
            .mutateAsync({
                awarded_score: values.is_sample ? 0 : values.awarded_score,
                is_sample: values.is_sample,
                ...(values.use_generator
                    ? { generator_id: values.generator_id, test_count: values.test_count }
                    : {}),
            })
            .then((cluster) => {
                toast.success(
                    t("managementProblems.clusters.dialog.created"),
                    basePath
                        ? {
                              action: {
                                  label: t("managementProblems.clusters.dialog.open"),
                                  onClick: () => navigate(`${basePath}/${cluster.id}`),
                              },
                          }
                        : undefined
                );
                setOpen(false);
                form.reset(defaults);
            })
    );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger ?? (
                    <Button size="sm">
                        <Plus />
                        {t("managementProblems.clusters.create")}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("managementProblems.clusters.dialog.title")}</DialogTitle>
                    <DialogDescription className="wrap-anywhere">
                        {t("managementProblems.clusters.dialog.description", {
                            problem: problemTitle,
                        })}
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form
                        onSubmit={(event) => {
                            // a portal keeps React ancestry: don't let this reach a form behind it
                            event.stopPropagation();
                            void submit(event);
                        }}
                        className="flex flex-col gap-4"
                    >
                        <NumberField
                            control={form.control}
                            name="awarded_score"
                            label={t("managementProblems.clusters.dialog.score")}
                            unit={t("managementProblems.studio.pts")}
                            min={0}
                            disabled={isSample}
                        />
                        <ToggleRow
                            form={form}
                            name="is_sample"
                            label={t("managementProblems.clusters.dialog.sample")}
                            hint={t("managementProblems.clusters.dialog.sampleHint")}
                        />
                        <ToggleRow
                            form={form}
                            name="use_generator"
                            label={t("managementProblems.clusters.dialog.useGenerator")}
                            hint={t("managementProblems.clusters.dialog.useGeneratorHint")}
                        />
                        {useGenerator && <GeneratorSetup form={form} generators={generators} />}
                        <DialogFooter>
                            <Button type="submit" disabled={create.isPending}>
                                {t("managementProblems.clusters.dialog.create")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
