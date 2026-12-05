import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { useUpdateProblem, type VisibleProblem } from "@/api/problems";
import {
    draftToPayload,
    FIELD_VIEW,
    type ProblemDraft,
    problemSchema,
    problemToDraft,
} from "@/features/management/problems/problemDraft";
import { submitForm } from "@/features/management/problems/studio";
import { type ProblemView, viewPath } from "@/features/management/problems/studioPaths";

/**
 * The problem's editable draft. One form covers the statement, the limits, the evaluation and
 * the reference solution, so they are saved together and a view can be left half-edited.
 */
export const useProblemDraft = (problem: VisibleProblem, base: string) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const update = useUpdateProblem(problem.id);
    const schema = useMemo(() => problemSchema(t), [t]);
    const form = useForm<ProblemDraft>({
        resolver: zodResolver(schema),
        defaultValues: problemToDraft(problem),
    });
    const { isDirty, dirtyFields, isSubmitting } = form.formState;

    const dirtyViews = new Set<ProblemView>(
        isDirty
            ? (Object.keys(dirtyFields) as (keyof ProblemDraft)[])
                  .filter((field) => dirtyFields[field])
                  .map((field) => FIELD_VIEW[field])
            : []
    );

    const save = () =>
        submitForm(
            form,
            async (values) => {
                await update.mutateAsync(draftToPayload(values));
                form.reset(values);
                toast.success(t("managementProblems.draft.saved"));
            },
            (errors) => {
                // the offending field may sit on a view that is not on screen
                const [field] = Object.keys(errors) as (keyof ProblemDraft)[];

                if (field) navigate(viewPath(base, FIELD_VIEW[field]));

                toast.error(t("managementProblems.draft.invalid"));
            }
        );

    return {
        form,
        draft: {
            dirty: isDirty,
            dirtyViews,
            saving: isSubmitting,
            save,
            discard: () => form.reset(),
        },
    };
};
