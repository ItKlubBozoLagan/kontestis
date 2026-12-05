import type { EvaluationLanguage, EvaluationVariant } from "@kontestis/models";
import type { TFunction } from "i18next";
import { z } from "zod";

import type { ProblemFormValues } from "@/api/problems";
import type { ProblemView } from "@/features/management/problems/studioPaths";

export const VARIANTS: EvaluationVariant[] = ["plain", "checker", "interactive", "output-only"];

const LANGUAGES = [
    "c",
    "cpp",
    "python",
    "java",
    "go",
    "rust",
    "gnu_asm_x86_linux",
    "ocaml",
    "output-only",
] as const;

/** Languages a reference solution can be written in. */
export const SOLUTION_LANGUAGES: EvaluationLanguage[] = [
    "python",
    "cpp",
    "c",
    "java",
    "go",
    "rust",
    "output-only",
];

export const TIME_LIMIT = { min: 50, max: 10_000 };
export const MEMORY_LIMIT = { min: 32, max: 10_240 };

// a checker reading `<separator> input <separator> expected output <separator> submission output`
export const DEFAULT_CHECKER = `def read_until(separator):
    out = ""
    while True:
        line = input()
        if line == separator:
            return out
        out += " " + line.strip()


while True:
    separator = input()
    if len(separator.strip()) > 0:
        break

read_until(separator)
out = read_until(separator)
subOut = read_until(separator)

print("AC" if out.strip() == subOut.strip() else "WA")
`;

/** Validation messages shared by the studio's forms, in the viewer's language. */
export const validationMessages = (t: TFunction) => ({
    required: t("managementProblems.validation.required"),
    integer: t("managementProblems.validation.integer"),
    range: (min: number, max: number) => t("managementProblems.validation.range", { min, max }),
    min: (min: number) => t("managementProblems.validation.min", { min }),
    maxLength: (max: number) => t("managementProblems.validation.maxLength", { max }),
});

/** A whole number within `[min, max]`. */
export const boundedInt = (t: TFunction, min: number, max: number) => {
    const messages = validationMessages(t);

    return z
        .number(messages.required)
        .int(messages.integer)
        .min(min, messages.range(min, max))
        .max(max, messages.range(min, max));
};

export const problemSchema = (t: TFunction) => {
    const messages = validationMessages(t);

    return z
        .object({
            title: z.string().trim().min(1, messages.required),
            // a problem may be saved before its statement is written; readiness flags it
            description: z.string(),
            time_limit_millis: boundedInt(t, TIME_LIMIT.min, TIME_LIMIT.max),
            memory_limit_megabytes: boundedInt(t, MEMORY_LIMIT.min, MEMORY_LIMIT.max),
            evaluation_variant: z.enum(["plain", "checker", "interactive", "output-only"]),
            evaluation_language: z.enum(LANGUAGES),
            evaluation_script: z.string(),
            solution_language: z.enum(LANGUAGES),
            solution_code: z.string(),
            tags: z.array(z.string()),
        })
        .refine(
            (values) =>
                values.evaluation_variant === "plain" || values.evaluation_script.trim().length > 0,
            { path: ["evaluation_script"], message: messages.required }
        );
};

export type ProblemDraft = z.infer<ReturnType<typeof problemSchema>>;

export const emptyProblem = (): ProblemDraft => ({
    title: "",
    description: "",
    time_limit_millis: 1000,
    memory_limit_megabytes: 256,
    evaluation_variant: "plain",
    evaluation_language: "python",
    evaluation_script: DEFAULT_CHECKER,
    solution_language: "python",
    solution_code: "",
    tags: [],
});

export const problemToDraft = (
    problem: Partial<ProblemFormValues> & { title: string; description: string }
): ProblemDraft => ({
    ...emptyProblem(),
    ...problem,
    evaluation_language: (problem.evaluation_language ??
        "python") as ProblemDraft["evaluation_language"],
    solution_language: (problem.solution_language ?? "python") as ProblemDraft["solution_language"],
    evaluation_script: problem.evaluation_script ?? "",
    solution_code: problem.solution_code ?? "",
    tags: [...(problem.tags ?? [])].sort(),
});

export const draftToPayload = (values: ProblemDraft): ProblemFormValues => ({
    ...values,
    evaluation_language: values.evaluation_language as EvaluationLanguage,
    solution_language: values.solution_language as EvaluationLanguage,
});

/** The view each field is edited on: marks unsaved views and finds the one with an error. */
export const FIELD_VIEW: Record<keyof ProblemDraft, ProblemView> = {
    title: "statement",
    description: "statement",
    time_limit_millis: "setup",
    memory_limit_megabytes: "setup",
    evaluation_variant: "setup",
    evaluation_language: "setup",
    evaluation_script: "setup",
    tags: "setup",
    solution_language: "solution",
    solution_code: "solution",
};
