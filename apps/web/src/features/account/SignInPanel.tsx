import type { FullUser } from "@kontestis/models";
import { useTranslation } from "react-i18next";

import { CopyButton } from "@/components/common/CopyButton";
import { EduDetails, Field } from "@/features/account/EduDetails";
import { cn } from "@/lib/utils";

/**
 * How the viewer gets in and what Kontestis knows them as: the sign-in method, the name and
 * email it came with, the id support asks for, and the school identity linked on top of it.
 */
export const SignInPanel = ({ user, className }: { user: FullUser; className?: string }) => {
    const { t } = useTranslation();

    return (
        <section className={cn("panel flex min-w-0 flex-col", className)}>
            <header className="px-4 pt-3.5">
                <h2 className="eyebrow">{t("account.signIn.title")}</h2>
            </header>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 pt-3 pb-4 sm:grid-cols-2">
                <Field label={t("account.signIn.with")}>
                    <span className="font-sans font-medium">
                        {t(`account.signIn.${user.auth_source}`)}
                    </span>
                </Field>
                <Field label={t("account.signIn.name")}>
                    <span className="font-sans">{user.full_name}</span>
                </Field>
                <Field label={t("account.signIn.email")}>{user.email}</Field>
                <Field label={t("account.signIn.userId")}>
                    {user.id.toString()}
                    <CopyButton value={user.id.toString()} />
                </Field>
            </dl>
            <EduDetails user={user} />
        </section>
    );
};
