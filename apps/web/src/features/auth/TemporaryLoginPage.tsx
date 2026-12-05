import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { z } from "zod";

import { useTemporaryLogin } from "@/api/auth";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { AuthLayout, useGuestLink } from "@/features/auth/AuthLayout";
import { Notice } from "@/features/auth/Notice";
import { PasswordInput } from "@/features/auth/PasswordInput";

// big enough for a thumb, and 16px so a phone does not zoom into the field
const fieldClass = "bg-card h-12 text-[16px]";

/**
 * Contest-day login for pupils with a username on a paper slip, often on a phone and often
 * nervous: two large fields, the keyboard already open, no autocorrect fighting the username,
 * a password that can be revealed to check it, and an error that says what to look at.
 */
export const TemporaryLoginPage = () => {
    const { t } = useTranslation();
    const guestLink = useGuestLink();
    const login = useTemporaryLogin();
    const schema = useMemo(
        () =>
            z.object({
                username: z.string().trim().min(1, t("auth.validation.username")),
                password: z.string().min(1, t("auth.validation.password")).max(1024),
            }),
        [t]
    );
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { username: "", password: "" },
    });

    return (
        <AuthLayout
            eyebrow={t("auth.temporary.eyebrow")}
            title={t("auth.temporary.title")}
            description={t("auth.temporary.subtitle")}
            showcase={false}
            footer={
                <Link
                    to={guestLink("/login")}
                    className="hover:text-foreground inline-flex items-center gap-1.5"
                >
                    <ArrowLeft className="size-4" />
                    {t("auth.temporary.back")}
                </Link>
            }
        >
            <Form {...form}>
                <form
                    onSubmit={form.handleSubmit((values) => login.mutate(values))}
                    noValidate
                    className="flex w-full flex-col gap-4"
                >
                    {login.isError && (
                        <Notice tone="bad" hint={t("auth.temporary.invalidHint")}>
                            {t("auth.temporary.invalid")}
                        </Notice>
                    )}
                    <FormField
                        control={form.control}
                        name="username"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("auth.temporary.username")}</FormLabel>
                                <FormControl>
                                    <Input
                                        autoFocus
                                        autoComplete="username"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        enterKeyHint="next"
                                        placeholder="nap_jdoe"
                                        className={`${fieldClass} font-mono`}
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("auth.fields.password")}</FormLabel>
                                <FormControl>
                                    <PasswordInput
                                        autoComplete="current-password"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        enterKeyHint="go"
                                        className={fieldClass}
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <Button type="submit" disabled={login.isPending} className="h-12 text-base">
                        {login.isPending && <LoaderCircle className="animate-spin" />}
                        {t("auth.temporary.submit")}
                        {!login.isPending && <ArrowRight />}
                    </Button>
                </form>
            </Form>
        </AuthLayout>
    );
};
