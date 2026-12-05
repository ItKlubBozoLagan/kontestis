import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { problemQueries, useCreateTestcase, useUpdateTestcase } from "@/api/problems";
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
import { Form } from "@/components/ui/form";
import {
    sourceSchema,
    type TestcaseSource,
    TestcaseSourceFields,
} from "@/features/management/testcases/TestcaseSourceFields";

/**
 * Adds a testcase to a cluster. A generated one is complete as soon as it is created; one with
 * an uploaded input opens right away, because its files are the next thing to provide.
 */
export const CreateTestcaseDialog = ({
    problemId,
    clusterId,
    nextIndex,
    basePath,
    trigger,
}: {
    problemId: bigint;
    clusterId: bigint;
    /** Number the new testcase will get: the default generator input. */
    nextIndex: number;
    /** The cluster's page; the new testcase lives right below it. */
    basePath: string;
    /** Custom trigger element (defaults to a small "New …" button). */
    trigger?: ReactNode;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const create = useCreateTestcase(problemId, clusterId);
    const update = useUpdateTestcase(problemId, clusterId);
    const { data: generators } = useQuery({
        ...problemQueries.generators(problemId),
        enabled: open,
    });
    const schema = useMemo(() => sourceSchema(t, { requireInput: true }), [t]);
    const form = useForm<TestcaseSource>({
        resolver: zodResolver(schema),
        defaultValues: {
            input_type: "manual",
            output_type: "manual",
            generator_id: "",
            generator_input: String(nextIndex),
        },
    });
    const inputType = useWatch({ control: form.control, name: "input_type" });

    // the usual pairs: a generated input with a solved output, an uploaded input with its output
    useEffect(() => {
        form.setValue("output_type", inputType === "generator" ? "auto" : "manual");
    }, [inputType, form]);

    const submit = form.handleSubmit(async (values) => {
        const manual = values.input_type === "manual";
        const testcase = await create.mutateAsync(
            manual
                ? undefined
                : {
                      generator_id: values.generator_id,
                      generator_input: values.generator_input,
                      output_type: values.output_type,
                  }
        );

        // an uploaded-input testcase is born expecting an uploaded output as well
        if (manual && values.output_type === "auto")
            await update.mutateAsync({ testcaseId: testcase.id, output_type: "auto" });

        toast.success(t("managementProblems.testcases.dialog.created"));
        setOpen(false);
        form.reset();

        if (manual) navigate(`${basePath}/${testcase.id}`);
    });

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) form.setValue("generator_input", String(nextIndex));
            }}
        >
            <DialogTrigger asChild>
                {trigger ?? (
                    <Button size="sm">
                        <Plus />
                        {t("managementProblems.testcases.create")}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("managementProblems.testcases.dialog.title")}</DialogTitle>
                    <DialogDescription>
                        {inputType === "manual"
                            ? t("managementProblems.testcases.dialog.manualHint")
                            : t("managementProblems.testcases.dialog.generatorHint")}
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
                        <TestcaseSourceFields form={form} generators={generators} stacked />
                        <DialogFooter>
                            <Button type="submit" disabled={create.isPending || update.isPending}>
                                {t("managementProblems.testcases.dialog.create")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
