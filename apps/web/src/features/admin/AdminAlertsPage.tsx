import { AdminPermissions, type SiteNotification } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Clock3, Megaphone, Undo2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { notificationQueries, useCreateAlert } from "@/api/notifications";
import { userQueries } from "@/api/users";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Consequence, FIRST_PAGE, formatCount } from "@/features/admin/parts";
import { useDateLocale } from "@/hooks/useDateLocale";
import { formatDateTime } from "@/lib/format";
import { isAdmin } from "@/lib/permissions";

/** The alert as users will meet it on their home page, so wording is judged in place. */
const Preview = ({ message }: { message: string }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-1.5">
            <span className="eyebrow">{t("admin.alerts.preview")}</span>
            <div className="bg-muted/50 flex flex-col gap-1 rounded-md border px-3 py-2">
                <span className="text-muted-foreground text-xs">{t("admin.alerts.justNow")}</span>
                <span className="break-words whitespace-pre-line">{message}</span>
            </div>
        </div>
    );
};

/**
 * Writing an alert: the message, what it will look like, and — before the button — exactly
 * who gets it, for how long, and that it cannot be taken back. The confirmation repeats the
 * text, because that is the last moment a typo can be caught.
 */
const Composer = () => {
    const { t } = useTranslation();
    const [message, setMessage] = useState("");
    const createAlert = useCreateAlert();
    const { data: users } = useQuery(userQueries.search(FIRST_PAGE));
    const text = message.trim();
    const audience = users ? formatCount(users.total) : undefined;

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <h2 className="eyebrow px-1">{t("admin.alerts.create")}</h2>
            <div className="panel flex flex-col gap-4 p-4">
                <Textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder={t("admin.alerts.placeholder")}
                    aria-label={t("admin.alerts.message")}
                    className="min-h-28"
                />
                {text && <Preview message={text} />}
                <ul className="text-muted-foreground flex flex-col gap-2 text-sm">
                    <Consequence icon={Users}>
                        {audience
                            ? t("admin.alerts.reach", { count: users?.total, audience })
                            : t("admin.alerts.reachAll")}
                    </Consequence>
                    <Consequence icon={Clock3}>{t("admin.alerts.lifetime")}</Consequence>
                    <Consequence icon={Undo2}>{t("admin.alerts.irreversible")}</Consequence>
                </ul>
                <ConfirmDialog
                    trigger={
                        <Button disabled={!text || createAlert.isPending} className="self-end">
                            <Megaphone />
                            {t("admin.alerts.push")}
                        </Button>
                    }
                    title={
                        audience
                            ? t("admin.alerts.confirmTitle", { count: users?.total, audience })
                            : t("admin.alerts.confirmTitleAll")
                    }
                    description={
                        <span className="flex flex-col gap-3">
                            <span className="bg-muted/50 text-foreground block max-h-48 overflow-y-auto rounded-md border px-3 py-2 break-words whitespace-pre-line">
                                {text}
                            </span>
                            <span>{t("admin.alerts.confirmDescription")}</span>
                        </span>
                    }
                    confirmLabel={t("admin.alerts.confirm")}
                    destructive={false}
                    onConfirm={() =>
                        createAlert.mutateAsync(text, {
                            onSuccess: () => {
                                setMessage("");
                                toast.success(t("admin.alerts.pushed"));
                            },
                        })
                    }
                />
            </div>
        </section>
    );
};

const Sent = ({ alerts }: { alerts: SiteNotification[] | undefined }) => {
    const { t } = useTranslation();
    const locale = useDateLocale();

    if (!alerts) return <Skeleton className="h-32 w-full rounded-xl" />;

    if (alerts.length === 0)
        return (
            <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-10 text-center text-sm">
                {t("admin.alerts.empty")}
            </p>
        );

    return (
        <ol className="panel divide-y overflow-hidden">
            {alerts.map((alert) => (
                <li key={alert.id.toString()} className="flex flex-col gap-1 px-4 py-3">
                    <time
                        className="text-muted-foreground font-mono text-xs"
                        dateTime={alert.created_at.toISOString()}
                        title={formatDateTime(alert.created_at)}
                    >
                        {formatDistanceToNow(alert.created_at, { addSuffix: true, locale })}
                    </time>
                    <p className="text-sm break-words whitespace-pre-line">{alert.data}</p>
                </li>
            ))}
        </ol>
    );
};

/**
 * Site alerts: a message pushed to every user at once. The composer sits next to what is
 * already out there, so an operator does not announce the same outage twice.
 */
export const AdminAlertsPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const { data: notifications } = useQuery(notificationQueries.all());

    const alerts = useMemo(
        () =>
            notifications
                ?.filter((it) => it.type === "alert")
                .sort((a, b) => b.created_at.getTime() - a.created_at.getTime()),
        [notifications]
    );

    return (
        <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
            {isAdmin(user, AdminPermissions.ADD_ALERTS) ? (
                <Composer />
            ) : (
                <p className="text-muted-foreground h-fit rounded-xl border border-dashed px-4 py-10 text-center text-sm">
                    {t("admin.alerts.readOnly")}
                </p>
            )}
            <section className="flex min-w-0 flex-col gap-2">
                <h2 className="eyebrow flex items-center justify-between px-1">
                    {t("admin.alerts.recent")}
                    {!!alerts?.length && (
                        <span className="font-mono tabular-nums">{alerts.length}</span>
                    )}
                </h2>
                <Sent alerts={alerts} />
            </section>
        </div>
    );
};
