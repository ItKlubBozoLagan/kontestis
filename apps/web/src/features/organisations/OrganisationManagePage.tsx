import { zodResolver } from "@hookform/resolvers/zod";
import { type Organisation, OrganisationPermissions } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronLeft, Copy, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { HttpError } from "@/api/http";
import { organisationQueries, useRenameOrganisation } from "@/api/organisations";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { IconAction } from "@/features/organisations/MemberRow";
import { DEFAULT_ORGANISATION_ID, organisationHref } from "@/features/organisations/model";
import { useOrganisationNameSchema } from "@/features/organisations/nameSchema";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { Roster } from "@/features/organisations/Roster";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDate } from "@/lib/format";
import { canInOrganisation } from "@/lib/permissions";
import { snowflakeTime } from "@/lib/snowflake";
import { useOrganisationStore } from "@/stores/organisation";

/** The title turned into a field: Enter saves, Escape puts the name back. */
const RenameForm = ({
    organisation,
    onDone,
}: {
    organisation: Organisation;
    onDone: () => void;
}) => {
    const { t } = useTranslation();
    const rename = useRenameOrganisation(organisation.id);
    const schema = useOrganisationNameSchema();
    const form = useForm({ resolver: zodResolver(schema), values: { name: organisation.name } });

    const onSubmit = form.handleSubmit((values) => {
        if (values.name === organisation.name) return onDone();

        rename.mutate(values, {
            onSuccess: () => {
                toast.success(t("organisations.manage.renamed"));
                onDone();
            },
            onError: (error: HttpError) => {
                if (error.status === 409)
                    form.setError("name", { message: t("organisations.manage.conflict") });
                else toast.error(error.message || t("errors.generic"));
            },
        });
    });

    return (
        <Form {...form}>
            <form onSubmit={onSubmit} className="flex w-full max-w-lg items-start gap-1.5">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem className="min-w-0 flex-1 gap-1">
                            <FormControl>
                                <Input
                                    autoFocus
                                    aria-label={t("organisations.manage.name")}
                                    className="bg-card h-10 text-xl font-semibold tracking-tight md:text-xl"
                                    onFocus={(event) => event.target.select()}
                                    onKeyDown={(event) => event.key === "Escape" && onDone()}
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button
                    type="submit"
                    size="icon"
                    className="size-10"
                    disabled={rename.isPending}
                    aria-label={t("common.save")}
                >
                    <Check />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    onClick={onDone}
                    aria-label={t("common.cancel")}
                >
                    <X />
                </Button>
            </form>
        </Form>
    );
};

/** The id support asks for, copied with one click. */
const CopyId = ({ id }: { id: string }) => {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;

        const timeout = setTimeout(() => setCopied(false), 1500);

        return () => clearTimeout(timeout);
    }, [copied]);

    return (
        <button
            type="button"
            title={copied ? t("common.copied") : t("common.copy")}
            onClick={() => navigator.clipboard.writeText(id).then(() => setCopied(true))}
            className="hover:text-foreground focus-visible:ring-ring flex items-center gap-1.5 rounded font-mono text-xs outline-none focus-visible:ring-2"
        >
            {t("organisations.manage.id")} {id}
            {copied ? <Check className="text-ok size-3.5" /> : <Copy className="size-3.5" />}
        </button>
    );
};

const Header = ({
    organisation,
    memberCount,
    canRename,
}: {
    organisation: Organisation;
    memberCount: number;
    canRename: boolean;
}) => {
    const { t } = useTranslation();
    const [renaming, setRenaming] = useState(false);
    const isCurrent = useOrganisationStore(
        (state) => state.organisationId === organisation.id.toString()
    );
    const isDefault = organisation.id === DEFAULT_ORGANISATION_ID;

    return (
        <header className="flex flex-col gap-4">
            <Link
                to="/organisations"
                className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1 text-sm"
            >
                <ChevronLeft className="size-4" />
                {t("organisations.manage.back")}
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                    <OrganisationMark
                        name={organisation.name}
                        src={organisation.avatar_url || undefined}
                        active={isCurrent}
                        className="size-14 rounded-xl text-xl"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        {renaming ? (
                            <RenameForm
                                organisation={organisation}
                                onDone={() => setRenaming(false)}
                            />
                        ) : (
                            <div className="flex min-w-0 items-center gap-1.5">
                                <h1 className="min-w-0 text-3xl leading-tight font-semibold tracking-tight break-words">
                                    {organisation.name}
                                </h1>
                                {canRename && (
                                    <IconAction
                                        label={t("organisations.manage.rename")}
                                        onClick={() => setRenaming(true)}
                                    >
                                        <Pencil />
                                    </IconAction>
                                )}
                            </div>
                        )}
                        <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                            <span>
                                {t("organisations.manage.memberCount", { count: memberCount })}
                            </span>
                            {!isDefault && (
                                <>
                                    <span>·</span>
                                    <span>
                                        {t("organisations.manage.created", {
                                            date: formatDate(snowflakeTime(organisation.id)),
                                        })}
                                    </span>
                                </>
                            )}
                            <span>·</span>
                            <CopyId id={organisation.id.toString()} />
                        </p>
                    </div>
                </div>
                {!isCurrent && (
                    <Button variant="outline" asChild>
                        <Link to={organisationHref(organisation.id)}>
                            {t("organisations.manage.open")}
                            <ArrowRight />
                        </Link>
                    </Button>
                )}
            </div>
            {isDefault && (
                <p className="text-muted-foreground text-sm">{t("organisations.manage.public")}</p>
            )}
        </header>
    );
};

/**
 * An organisation's members and settings. The page is the roster — who is here, in what role,
 * how they rank — with the organisation itself reduced to a header: its name (renamed in place
 * by whoever may), size, age and id.
 */
export const OrganisationManagePage = () => {
    const user = useCurrentUser();
    const { organisationId = "0" } = useParams<{ organisationId: string }>();
    const { data: organisation } = useSuspenseQuery(organisationQueries.detail(organisationId));
    const { data: members } = useSuspenseQuery(organisationQueries.members(organisationId));

    usePageTitle(organisation.name);

    const own = members.find((member) => member.user_id === user.id)?.permissions;

    return (
        <div className="animate-rise mx-auto flex w-full max-w-[920px] flex-col gap-6">
            <Header
                organisation={organisation}
                memberCount={members.length}
                // the public organisation is built in and has no name of its own to change
                canRename={
                    organisation.id !== DEFAULT_ORGANISATION_ID &&
                    canInOrganisation(user, own, OrganisationPermissions.ADMIN)
                }
            />
            <Roster organisation={organisation} members={members} />
        </div>
    );
};
