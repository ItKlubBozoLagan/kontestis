import type { Generator } from "@kontestis/models";
import type { TFunction } from "i18next";
import { FileUp, type LucideIcon, Sparkles, Wand2 } from "lucide-react";
import type { ReactNode } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { validationMessages } from "@/features/management/problems/problemDraft";
import { cn } from "@/lib/utils";

const INPUT_LIMIT = 1024;

/**
 * Where a testcase's two files come from. A new testcase must name what it hands its generator;
 * an existing one may keep an empty generator input, as testcases created elsewhere do.
 */
export const sourceSchema = (t: TFunction, { requireInput }: { requireInput: boolean }) => {
    const messages = validationMessages(t);

    return z
        .object({
            input_type: z.enum(["manual", "generator"]),
            output_type: z.enum(["auto", "manual"]),
            generator_id: z.string(),
            generator_input: z.string().max(INPUT_LIMIT, messages.maxLength(INPUT_LIMIT)),
        })
        .refine((values) => values.input_type === "manual" || values.generator_id.length > 0, {
            path: ["generator_id"],
            message: messages.required,
        })
        .refine(
            (values) =>
                !requireInput ||
                values.input_type === "manual" ||
                values.generator_input.trim().length > 0,
            { path: ["generator_input"], message: messages.required }
        );
};

export type TestcaseSource = z.infer<ReturnType<typeof sourceSchema>>;

type Option<V extends string> = { value: V; icon: LucideIcon; label: string; hint: string };

const Choice = <V extends string>({
    label,
    value,
    options,
    disabled,
    onChange,
    children,
}: {
    label: string;
    value: V;
    options: Option<V>[];
    disabled: boolean;
    onChange: (value: V) => void;
    children?: ReactNode;
}) => (
    <FormItem className="content-start">
        <FormLabel>{label}</FormLabel>
        <FormControl>
            <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                disabled={disabled}
                value={value}
                onValueChange={(next) => next && onChange(next as V)}
                className="w-full sm:w-fit"
            >
                {options.map((option) => (
                    <ToggleGroupItem
                        key={option.value}
                        value={option.value}
                        className="flex-1 gap-1.5 px-3 sm:flex-none"
                    >
                        <option.icon className="size-3.5" />
                        {option.label}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </FormControl>
        <FormDescription className="text-xs">
            {options.find((option) => option.value === value)?.hint}
        </FormDescription>
        {children}
    </FormItem>
);

const GeneratorPicker = ({
    form,
    generators,
    disabled,
}: {
    form: UseFormReturn<TestcaseSource>;
    generators: Generator[] | undefined;
    disabled: boolean;
}) => {
    const { t } = useTranslation();

    return (
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
            <FormField
                control={form.control}
                name="generator_id"
                render={({ field }) => (
                    <FormItem className="content-start">
                        <FormLabel>{t("managementProblems.testcase.generator")}</FormLabel>
                        {generators?.length === 0 ? (
                            <p className="text-partial text-sm">
                                {t("managementProblems.clusters.dialog.noGenerators")}
                            </p>
                        ) : (
                            <Select
                                value={field.value}
                                onValueChange={field.onChange}
                                disabled={disabled}
                            >
                                <FormControl>
                                    <SelectTrigger className="w-full">
                                        <SelectValue
                                            placeholder={t(
                                                "managementProblems.clusters.dialog.selectGenerator"
                                            )}
                                        />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {generators?.map((generator) => (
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
            <FormField
                control={form.control}
                name="generator_input"
                render={({ field }) => (
                    <FormItem className="content-start">
                        <FormLabel>{t("managementProblems.testcase.generatorInput")}</FormLabel>
                        <FormControl>
                            <Input
                                className="font-mono"
                                autoComplete="off"
                                disabled={disabled}
                                {...field}
                            />
                        </FormControl>
                        <FormDescription className="text-xs">
                            {t("managementProblems.testcases.dialog.generatorInputHint")}
                        </FormDescription>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
    );
};

/**
 * The two decisions behind every testcase — where the input comes from (an uploaded file or a
 * generator) and where the expected output comes from (the reference solution or an uploaded
 * file) — as two side-by-side choices. Shared by the create dialog and the testcase page.
 */
export const TestcaseSourceFields = ({
    form,
    generators,
    disabled = false,
    stacked = false,
}: {
    form: UseFormReturn<TestcaseSource>;
    /** `undefined` while loading. */
    generators: Generator[] | undefined;
    disabled?: boolean;
    /** One column (in a dialog) instead of input and output next to each other. */
    stacked?: boolean;
}) => {
    const { t } = useTranslation();
    const inputType = useWatch({ control: form.control, name: "input_type" });

    return (
        <div className={cn("grid gap-x-5 gap-y-4", !stacked && "xl:grid-cols-2")}>
            <FormField
                control={form.control}
                name="input_type"
                render={({ field }) => (
                    <Choice
                        label={t("managementProblems.testcase.inputType")}
                        value={field.value}
                        disabled={disabled}
                        onChange={field.onChange}
                        options={[
                            {
                                value: "manual",
                                icon: FileUp,
                                label: t("managementProblems.types.manual"),
                                hint: t("managementProblems.testcase.hints.manualInput"),
                            },
                            {
                                value: "generator",
                                icon: Wand2,
                                label: t("managementProblems.types.generator"),
                                hint: t("managementProblems.testcase.hints.generatorInput"),
                            },
                        ]}
                    >
                        {inputType === "generator" && (
                            <GeneratorPicker
                                form={form}
                                generators={generators}
                                disabled={disabled}
                            />
                        )}
                    </Choice>
                )}
            />
            <FormField
                control={form.control}
                name="output_type"
                render={({ field }) => (
                    <Choice
                        label={t("managementProblems.testcase.outputType")}
                        value={field.value}
                        disabled={disabled}
                        onChange={field.onChange}
                        options={[
                            {
                                value: "auto",
                                icon: Sparkles,
                                label: t("managementProblems.types.auto"),
                                hint: t("managementProblems.testcase.hints.autoOutput"),
                            },
                            {
                                value: "manual",
                                icon: FileUp,
                                label: t("managementProblems.types.manual"),
                                hint: t("managementProblems.testcase.hints.manualOutput"),
                            },
                        ]}
                    />
                )}
            />
        </div>
    );
};
