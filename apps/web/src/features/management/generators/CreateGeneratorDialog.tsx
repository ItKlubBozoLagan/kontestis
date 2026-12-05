import { Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useCreateGenerator } from "@/api/problems";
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
    emptyGenerator,
    GeneratorFields,
    useGeneratorForm,
} from "@/features/management/generators/GeneratorForm";

/**
 * Writes a new generator without leaving the page: it is usually created on the way to
 * something else (a cluster or a testcase that needs it), from the tree or the generator list.
 */
export const CreateGeneratorDialog = ({
    problemId,
    trigger,
}: {
    problemId: bigint;
    /** Custom trigger element (defaults to a small "New …" button). */
    trigger?: ReactNode;
}) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const create = useCreateGenerator(problemId);
    const form = useGeneratorForm(emptyGenerator());

    const submit = form.handleSubmit((values) =>
        create.mutateAsync(values).then(() => {
            toast.success(t("managementProblems.generators.dialog.created"));
            setOpen(false);
            form.reset(emptyGenerator());
        })
    );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger ?? (
                    <Button size="sm">
                        <Plus />
                        {t("managementProblems.generators.create")}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{t("managementProblems.generators.dialog.title")}</DialogTitle>
                    <DialogDescription>
                        {t("managementProblems.generators.description")}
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
                        <GeneratorFields form={form} maxHeight="50svh" />
                        <DialogFooter>
                            <Button type="submit" disabled={create.isPending}>
                                {t("managementProblems.generators.dialog.create")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
