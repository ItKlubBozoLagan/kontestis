import { zodResolver } from "@hookform/resolvers/zod";
import type { EvaluationLanguage } from "@kontestis/models";
import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import type { GeneratorFormValues } from "@/api/problems";
import { CodeEditor } from "@/components/code/CodeEditor";
import { TOOLING_LANGUAGES } from "@/components/code/languages";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CodeFileButton } from "@/features/management/problems/CodeFileButton";
import { LanguageSelect } from "@/features/management/problems/LanguageSelect";
import { validationMessages } from "@/features/management/problems/problemDraft";
import { cn } from "@/lib/utils";

const NAME_LIMIT = 255;

const generatorSchema = (t: TFunction) => {
    const messages = validationMessages(t);

    return z.object({
        name: z
            .string()
            .trim()
            .min(1, messages.required)
            .max(NAME_LIMIT, messages.maxLength(NAME_LIMIT)),
        language: z.enum(["python", "cpp", "c", "java", "go", "rust"]),
        code: z.string().refine((code) => code.trim().length > 0, messages.required),
    });
};

export type GeneratorDraft = z.infer<ReturnType<typeof generatorSchema>>;

export const GENERATOR_TEMPLATE = `import random
import sys

# the generator input (e.g. the testcase number) arrives on stdin
seed = int(sys.stdin.readline())
random.seed(seed)

n = random.randint(1, 10 * seed)
print(n)
print(*[random.randint(1, 1000) for _ in range(n)])
`;

export const emptyGenerator = (): GeneratorDraft => ({
    name: "",
    language: "python",
    code: GENERATOR_TEMPLATE,
});

export const generatorToDraft = (generator: GeneratorFormValues): GeneratorDraft => ({
    name: generator.name,
    language: generator.language as GeneratorDraft["language"],
    code: generator.code,
});

export const useGeneratorForm = (defaultValues: GeneratorDraft) => {
    const { t } = useTranslation();
    const schema = useMemo(() => generatorSchema(t), [t]);

    return useForm<GeneratorDraft>({ resolver: zodResolver(schema), defaultValues });
};

/**
 * A generator's name, language and source. The create dialog and the generator's own page frame
 * the same fields differently, so the form (and its save button) lives with whoever renders
 * this.
 */
export const GeneratorFields = ({
    form,
    disabled = false,
    flush = false,
    minHeight = "320px",
    maxHeight,
}: {
    form: UseFormReturn<GeneratorDraft>;
    disabled?: boolean;
    /** Inside a panel that supplies the frame: no border of its own, edge-to-edge editor. */
    flush?: boolean;
    minHeight?: string;
    maxHeight?: string;
}) => {
    const { t } = useTranslation();
    const language = useWatch({ control: form.control, name: "language" });

    return (
        <>
            <div className={cn("flex flex-wrap items-end gap-3", flush && "border-b px-4 py-3")}>
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem className="min-w-48 flex-1">
                            <FormLabel>{t("managementProblems.generators.name")}</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    autoComplete="off"
                                    disabled={disabled}
                                    placeholder={t("managementProblems.generators.namePlaceholder")}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="language"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("managementProblems.generators.language")}</FormLabel>
                            <LanguageSelect
                                value={field.value}
                                onChange={field.onChange}
                                disabled={disabled}
                            />
                        </FormItem>
                    )}
                />
                {!disabled && (
                    <CodeFileButton
                        onLoad={(code, detected) => {
                            form.setValue("code", code, {
                                shouldDirty: true,
                                shouldValidate: true,
                            });

                            if (detected && TOOLING_LANGUAGES.includes(detected))
                                form.setValue("language", detected as GeneratorDraft["language"], {
                                    shouldDirty: true,
                                });
                        }}
                    />
                )}
            </div>
            <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                    <FormItem className="gap-0">
                        <FormLabel className="sr-only">
                            {t("managementProblems.generators.code")}
                        </FormLabel>
                        <CodeEditor
                            value={field.value}
                            onChange={field.onChange}
                            language={language as EvaluationLanguage}
                            readOnly={disabled}
                            minHeight={minHeight}
                            maxHeight={maxHeight}
                            className={cn(flush && "rounded-none border-0")}
                        />
                        <FormMessage className={flush ? "border-t px-4 py-2" : "pt-2"} />
                    </FormItem>
                )}
            />
        </>
    );
};
