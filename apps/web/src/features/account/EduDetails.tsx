import type { FullUser } from "@kontestis/models";
import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { AaiEduButton } from "@/features/auth/AaiEduButton";
import { formatDate } from "@/lib/format";

/** One fact about an identity: a quiet label over a value that may be long and unbreakable. */
export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="flex min-w-0 items-center gap-1.5 font-mono text-sm break-all">
            {children}
        </dd>
    </div>
);

/**
 * The AAI@EduHr (school) identity: what it says about the viewer once linked, or — when it is
 * not — why linking is worth it, with the button that starts the round trip.
 */
export const EduDetails = ({ user }: { user: FullUser }) => {
    const { t } = useTranslation();

    if (!user.is_edu)
        return (
            <div className="flex flex-col gap-3 border-t px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="eyebrow">{t("account.aaiedu.title")}</h3>
                    <span className="text-muted-foreground text-xs">
                        {t("account.aaiedu.notLinked")}
                    </span>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-muted-foreground max-w-prose text-sm">
                        {t("account.aaiedu.linkDescription")}
                    </p>
                    <AaiEduButton purpose="link" className="w-full shrink-0 sm:w-64" />
                </div>
            </div>
        );

    const edu = user.edu_data;

    return (
        <div className="flex flex-col gap-3 border-t px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
                <h3 className="eyebrow">{t("account.aaiedu.title")}</h3>
                <span className="text-ok flex items-center gap-1 text-xs font-medium">
                    <CheckCircle2 className="size-3.5" />
                    {t("account.aaiedu.linked")}
                </span>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <Field label={t("account.aaiedu.userId")}>{edu.uid}</Field>
                <Field label={t("account.aaiedu.fullName")}>{edu.full_name}</Field>
                <Field label={t("account.aaiedu.email")}>{edu.email}</Field>
                <Field label={t("account.aaiedu.associatedOrg")}>{edu.associated_org}</Field>
                {edu.dob && (
                    <Field label={t("account.aaiedu.dob")}>{formatDate(new Date(edu.dob))}</Field>
                )}
                {edu.student_category && (
                    <Field label={t("account.aaiedu.studentCategory")}>
                        {edu.student_category}
                    </Field>
                )}
                {edu.professional_status && (
                    <Field label={t("account.aaiedu.professionalStatus")}>
                        {edu.professional_status}
                    </Field>
                )}
            </dl>
        </div>
    );
};
