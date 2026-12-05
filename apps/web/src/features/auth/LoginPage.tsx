import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, LoaderCircle, Ticket } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router";
import { z } from "zod";

import { useManagedLogin } from "@/api/auth";
import type { HttpError } from "@/api/http";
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
import { CaptchaProvider } from "@/features/auth/CaptchaProvider";
import { Divider, fieldClass } from "@/features/auth/FormParts";
import { Notice, type NoticeTone } from "@/features/auth/Notice";
import { PasswordInput } from "@/features/auth/PasswordInput";
import { SsoButtons } from "@/features/auth/SsoButtons";
import { useCaptcha } from "@/hooks/useCaptcha";

type Status = { tone: NoticeTone; message: string } | null;

const EmailLoginForm = ({ onStatus }: { onStatus: (status: Status) => void }) => {
    const { t } = useTranslation();
    const getCaptcha = useCaptcha();
    const login = useManagedLogin();
    const schema = useMemo(
        () =>
            z.object({
                email: z.email(t("auth.validation.email")),
                password: z.string().min(4, t("auth.validation.password")).max(1024),
            }),
        [t]
    );
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { email: "", password: "" },
    });

    const explain = (error: HttpError): Status => {
        if (error.status === 401) return { tone: "bad", message: t("auth.login.errors.invalid") };

        if (error.status === 403) return { tone: "bad", message: t("auth.login.errors.captcha") };

        if (error.status === 422)
            return error.message === "verification-repeat"
                ? { tone: "info", message: t("auth.login.verificationResent") }
                : { tone: "bad", message: t("auth.login.errors.unverified") };

        return { tone: "bad", message: t("auth.login.errors.generic") };
    };

    const onSubmit = form.handleSubmit(async (values) => {
        onStatus(null);

        let captcha: string;

        try {
            captcha = await getCaptcha();
        } catch {
            return onStatus({ tone: "bad", message: t("auth.login.errors.captchaUnavailable") });
        }

        login.mutate({ ...values, captcha }, { onError: (error) => onStatus(explain(error)) });
    });

    return (
        <Form {...form}>
            <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-4">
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
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("auth.fields.password")}</FormLabel>
                            <FormControl>
                                <PasswordInput
                                    autoComplete="current-password"
                                    className={fieldClass}
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" disabled={login.isPending} className="h-11 w-full">
                    {login.isPending && <LoaderCircle className="animate-spin" />}
                    {t("auth.login.submit")}
                </Button>
            </form>
        </Form>
    );
};

/**
 * Logging in, ordered by how people actually arrive: one-tap school or Google accounts first,
 * email and password below, and a clearly marked door for pupils holding a contest-day
 * username, who must not have to hunt for it.
 */
export const LoginPage = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const [params] = useSearchParams();
    const guestLink = useGuestLink();
    const [status, setStatus] = useState<Status>(null);

    const registered = (location.state as { registered?: boolean } | null)?.registered;

    return (
        <CaptchaProvider>
            <AuthLayout
                title={t("auth.login.title")}
                description={t("auth.login.subtitle")}
                footer={
                    <>
                        {t("auth.login.noAccount")}{" "}
                        <Link
                            to={guestLink("/register")}
                            className="text-primary font-medium hover:underline"
                        >
                            {t("auth.login.register")}
                        </Link>
                    </>
                }
            >
                {registered && !status && <Notice tone="ok">{t("auth.login.registered")}</Notice>}
                {params.has("confirmed") && !status && (
                    <Notice tone="ok">{t("auth.login.confirmed")}</Notice>
                )}
                {status && <Notice tone={status.tone}>{status.message}</Notice>}
                <SsoButtons onError={(message) => setStatus({ tone: "bad", message })} />
                <Divider>{t("auth.login.withEmail")}</Divider>
                <EmailLoginForm onStatus={setStatus} />
                <Link
                    to={guestLink("/temp-login")}
                    className="panel hover:bg-muted/50 focus-visible:ring-ring group flex items-center gap-3 px-3.5 py-3 outline-none focus-visible:ring-2"
                >
                    <span className="bg-partial/12 text-partial flex size-9 shrink-0 items-center justify-center rounded-lg">
                        <Ticket className="size-[18px]" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-foreground text-sm font-medium">
                            {t("auth.contestDay.title")}
                        </span>
                        <span className="text-muted-foreground text-xs">
                            {t("auth.contestDay.description")}
                        </span>
                    </span>
                    <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
            </AuthLayout>
        </CaptchaProvider>
    );
};
