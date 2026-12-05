import { zodResolver } from "@hookform/resolvers/zod";
import type { Organisation } from "@kontestis/models";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { HttpError } from "@/api/http";
import { useCreateOrganisation } from "@/api/organisations";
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
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useOrganisationNameSchema } from "@/features/organisations/nameSchema";

/**
 * Starts a new organisation from just a name. The caller decides what happens next through
 * `onCreated` — the picker takes the new owner straight to the roster, where the obvious next
 * step (adding people) is waiting.
 */
export const CreateOrganisationDialog = ({
    variant = "default",
    onCreated,
}: {
    variant?: "default" | "outline";
    onCreated?: (organisation: Organisation) => void;
}) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const create = useCreateOrganisation();
    const schema = useOrganisationNameSchema();
    const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: "" } });

    const onSubmit = form.handleSubmit((values) =>
        create.mutate(values, {
            onSuccess: (organisation) => {
                toast.success(t("organisations.create.created"));
                form.reset();
                setOpen(false);
                onCreated?.(organisation);
            },
            onError: (error: HttpError) => {
                if (error.status === 409)
                    form.setError("name", { message: t("organisations.create.conflict") });
                else toast.error(error.message || t("errors.generic"));
            },
        })
    );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant={variant}>
                    <Plus />
                    {t("organisations.select.create")}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("organisations.create.title")}</DialogTitle>
                    <DialogDescription>{t("organisations.create.description")}</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={onSubmit} className="flex flex-col gap-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("organisations.create.name")}</FormLabel>
                                    <FormControl>
                                        <Input autoFocus {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <DialogFooter>
                            <Button type="submit" disabled={create.isPending}>
                                {t("organisations.create.submit")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
