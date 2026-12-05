import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { z } from "zod";

import { useRegister } from "@/api/auth";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { AuthLayout, useGuestLink } from "@/features/auth/AuthLayout";
import { CaptchaProvider } from "@/features/auth/CaptchaProvider";
import { Divider, fieldClass } from "@/features/auth/FormParts";
import { Notice } from "@/features/auth/Notice";
import { PasswordInput } from "@/features/auth/PasswordInput";
import { SsoButtons } from "@/features/auth/SsoButtons";
import { useCaptcha } from "@/hooks/useCaptcha";

const MIN_NAME = 4;
const MIN_PASSWORD = 4;

const RegisterForm = ({ onError }: { onError: (message: string | null) => void }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const guestLink = useGuestLink();
    const getCaptcha = useCaptcha();
    const register = useRegister();
    const schema = useMemo(
        () =>
            z.object({
                full_name: z
                    .string()
                    .trim()
                    .min(MIN_NAME, t("auth.validation.fullName", { count: MIN_NAME }))
                    .max(128),
                email: z.email(t("auth.validation.email")),
                password: z
                    .string()
                    .min(MIN_PASSWORD, t("auth.validation.passwordShort", { count: MIN_PASSWORD }))
                    .max(1024),
            }),
        [t]
    );
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { full_name: "", email: "", password: "" },
    });

    const onSubmit = form.handleSubmit(async (values) => {
        onError(null);

        let captcha: string;

        try {
            captcha = await getCaptcha();
        } catch {
            return onError(t("auth.login.errors.captchaUnavailable"));
        }

        register.mutate(
            { ...values, captcha },
            {
                onSuccess: () => navigate(guestLink("/login"), { state: { registered: true } }),
                onError: (error) =>
                    onError(
                        error.status === 409
                            ? t("auth.register.errors.conflict")
                            : error.status === 403
                            ? t("auth.login.errors.captcha")
                            : t("auth.login.errors.generic")
                    ),
            }
        );
    });

    return (
        <Form {...form}>
            <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-4">
                <FormField
                    control={form.control}
                    name="full_name"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("auth.register.fullName")}</FormLabel>
                            <FormControl>
                                <Input
                                    autoFocus
                                    autoComplete="name"
                                    autoCapitalize="words"
                                    placeholder={t("auth.register.fullNamePlaceholder")}
                                    className={fieldClass}
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("auth.fields.email")}</FormLabel>
                            <FormControl>
                                <Input
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    placeholder="user@example.com"
                                    className={fieldClass}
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
                    render={({ field, fieldState }) => (
                        <FormItem>
                            <FormLabel>{t("auth.fields.password")}</FormLabel>
                            <FormControl>
                                <PasswordInput
                                    autoComplete="new-password"
                                    className={fieldClass}
                                    {...field}
                                />
                            </FormControl>
                            {!fieldState.error && (
                                <FormDescription>
                                    {t("auth.register.passwordHint", { count: MIN_PASSWORD })}
                                </FormDescription>
                            )}
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" disabled={register.isPending} className="h-11 w-full">
                    {register.isPending && <LoaderCircle className="animate-spin" />}
                    {t("auth.register.submit")}
                </Button>
                <p className="text-muted-foreground text-center text-xs">
                    {t("auth.register.confirmHint")}
                </p>
            </form>
        </Form>
    );
};

/**
 * Creating an account. The form asks for the three things the backend needs and says up front
 * that a confirmation email follows; below it are the school and Google buttons, because for
 * most visitors those make the form unnecessary.
 */
export const RegisterPage = () => {
    const { t } = useTranslation();
    const guestLink = useGuestLink();
    const [error, setError] = useState<string | null>(null);

    return (
        <CaptchaProvider>
            <AuthLayout
                title={t("auth.register.title")}
                description={t("auth.register.subtitle")}
                footer={
                    <>
                        {t("auth.register.haveAccount")}{" "}
                        <Link
                            to={guestLink("/login")}
                            className="text-primary font-medium hover:underline"
                        >
                            {t("auth.register.login")}
                        </Link>
                    </>
                }
            >
                {error && <Notice tone="bad">{error}</Notice>}
                <RegisterForm onError={setError} />
                <Divider>{t("auth.register.withSso")}</Divider>
                <div className="flex flex-col gap-2.5">
                    <SsoButtons onError={setError} />
                    <p className="text-muted-foreground text-center text-xs">
                        {t("auth.sso.hint")}
                    </p>
                </div>
            </AuthLayout>
        </CaptchaProvider>
    );
};
