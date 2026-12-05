import { zodResolver } from "@hookform/resolvers/zod";
import {
    type Organisation,
    type OrganisationMemberWithInfo,
    OrganisationPermissions,
} from "@kontestis/models";
import { Search, UserPlus } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";

import { useCurrentUser } from "@/api/auth";
import {
    useAddOrganisationMember,
    useRemoveOrganisationMember,
    useUpdateOrganisationMember,
} from "@/api/organisations";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
    type MemberActions,
    type MemberRights,
    MemberRow,
} from "@/features/organisations/MemberRow";
import { matchesSearch, type MemberRole, memberRole } from "@/features/organisations/model";
import { canInOrganisation } from "@/lib/permissions";

type Filter = "all" | "staff" | "members";
type Sort = "role" | "name" | "rating" | "domain";
type Entry = { member: OrganisationMemberWithInfo; role: MemberRole };

const FIRST = 50;
const STEP = 100;

const roleOrder: Record<MemberRole, number> = { owner: 0, admin: 1, staff: 2, member: 3 };

const byName = (a: Entry, b: Entry) => a.member.full_name.localeCompare(b.member.full_name);

const sorters: Record<Sort, (a: Entry, b: Entry) => number> = {
    role: (a, b) => roleOrder[a.role] - roleOrder[b.role] || byName(a, b),
    name: byName,
    rating: (a, b) => b.member.elo - a.member.elo || byName(a, b),
    domain: (a, b) => a.member.email_domain.localeCompare(b.member.email_domain) || byName(a, b),
};

const inFilter = (entry: Entry, filter: Filter) =>
    filter === "all" || (filter === "members") === (entry.role === "member");

/** The roster's first row: adding somebody takes an email address and Enter. */
const AddMemberForm = ({ organisationId }: { organisationId: bigint }) => {
    const { t } = useTranslation();
    const add = useAddOrganisationMember(organisationId);
    const schema = useMemo(
        () => z.object({ email: z.email(t("organisations.validation.email")) }),
        [t]
    );
    const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "" } });

    const onSubmit = form.handleSubmit(({ email }) =>
        add.mutate(
            { email: email.trim() },
            {
                onSuccess: () => {
                    toast.success(t("organisations.manage.members.added"));
                    form.reset();
                },
                onError: () =>
                    form.setError("email", {
                        message: t("organisations.manage.members.addFailed"),
                    }),
            }
        )
    );

    return (
        <Form {...form}>
            {/* noValidate: the message comes from the schema, not from the browser's own bubble */}
            <form
                noValidate
                onSubmit={onSubmit}
                className="bg-muted/40 flex items-start gap-3 px-3 py-2.5 sm:px-4"
            >
                <span className="bg-card text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed">
                    <UserPlus className="size-4" />
                </span>
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem className="min-w-0 flex-1 gap-1">
                            <FormControl>
                                <Input
                                    type="email"
                                    autoComplete="off"
                                    placeholder={t("organisations.manage.members.addPlaceholder")}
                                    aria-label={t("organisations.manage.members.addLabel")}
                                    className="bg-card h-9"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" disabled={add.isPending}>
                    <span className="hidden sm:inline">
                        {t("organisations.manage.members.add")}
                    </span>
                    <span className="sm:hidden">{t("common.add")}</span>
                </Button>
            </form>
        </Form>
    );
};

/** What the viewer may do to members, and the three mutations behind the row actions. */
const useRosterControl = (organisation: Organisation, members: OrganisationMemberWithInfo[]) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const update = useUpdateOrganisationMember(organisation.id);
    const remove = useRemoveOrganisationMember(organisation.id);
    const own = members.find((member) => member.user_id === user.id)?.permissions;

    const rights: MemberRights = {
        canEdit: canInOrganisation(user, own, OrganisationPermissions.EDIT_USER),
        canRemove: canInOrganisation(user, own, OrganisationPermissions.ADMIN),
        canGrant: (bit) => canInOrganisation(user, own, bit),
    };
    const saved = { onSuccess: () => toast.success(t("organisations.manage.members.saved")) };
    const actions: MemberActions = {
        savePermissions: (member, permissions) =>
            update.mutateAsync({ userId: member.user_id, permissions, elo: member.elo }, saved),
        saveElo: (member, elo) =>
            update.mutateAsync(
                { userId: member.user_id, permissions: BigInt(member.permissions), elo },
                saved
            ),
        remove: (member) =>
            remove.mutateAsync(member.user_id, {
                onSuccess: () => toast.success(t("organisations.manage.members.removed")),
            }),
    };

    return { userId: user.id, rights, actions };
};

/**
 * The organisation's people as a roster: the owner and staff on top, everybody else by name,
 * each with their role and rating. Search and the role filter narrow it down, sorting answers
 * "who is strongest"; adding somebody is the list's first row. Long rosters (the public
 * organisation has over a thousand members) are revealed in steps.
 */
export const Roster = ({
    organisation,
    members,
}: {
    organisation: Organisation;
    members: OrganisationMemberWithInfo[];
}) => {
    const { t } = useTranslation();
    const { userId, rights, actions } = useRosterControl(organisation, members);
    const [filter, setFilter] = useState<Filter>("all");
    const [sort, setSort] = useState<Sort>("role");
    const [search, setSearch] = useState("");
    const [shown, setShown] = useState(FIRST);
    const query = useDeferredValue(search).trim();

    const entries = useMemo(
        () => members.map((member): Entry => ({ member, role: memberRole(member, organisation) })),
        [members, organisation]
    );
    const staff = entries.filter((entry) => entry.role !== "member").length;
    const counts: Record<Filter, number> = {
        all: entries.length,
        staff,
        members: entries.length - staff,
    };
    const visible = useMemo(
        () =>
            entries
                .filter(
                    (entry) =>
                        inFilter(entry, filter) &&
                        (!query ||
                            matchesSearch(
                                `${entry.member.full_name} ${entry.member.email_domain}`,
                                query
                            ))
                )
                .sort(sorters[sort]),
        [entries, filter, sort, query]
    );
    const rest = visible.length - shown;

    return (
        <section className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                    <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={t("organisations.manage.members.search")}
                        aria-label={t("organisations.manage.members.search")}
                        className="bg-card h-8 pl-8"
                    />
                </div>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={filter}
                    aria-label={t("organisations.manage.filters.label")}
                    onValueChange={(value) => value && setFilter(value as Filter)}
                >
                    {(["all", "staff", "members"] as const).map((value) => (
                        <ToggleGroupItem key={value} value={value} className="gap-1.5 px-3">
                            {t(`organisations.manage.filters.${value}`)}
                            <span className="text-muted-foreground font-mono text-xs tabular-nums">
                                {counts[value]}
                            </span>
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
                    <SelectTrigger
                        size="sm"
                        className="bg-card ml-auto"
                        aria-label={t("organisations.manage.sort.label")}
                    >
                        <span className="text-muted-foreground hidden sm:inline">
                            {t("organisations.manage.sort.label")}
                        </span>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end">
                        {(["role", "name", "rating", "domain"] as const).map((value) => (
                            <SelectItem key={value} value={value}>
                                {t(`organisations.manage.sort.${value}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <ul className="panel divide-y overflow-hidden">
                {rights.canEdit && (
                    <li>
                        <AddMemberForm organisationId={organisation.id} />
                    </li>
                )}
                {visible.slice(0, shown).map(({ member, role }) => (
                    <MemberRow
                        key={member.id.toString()}
                        member={member}
                        organisation={organisation}
                        role={role}
                        isSelf={member.user_id === userId}
                        rights={rights}
                        actions={actions}
                    />
                ))}
                {visible.length === 0 && (
                    <li className="text-muted-foreground flex flex-col items-center gap-3 px-6 py-10 text-center text-sm">
                        {t("organisations.manage.members.empty")}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearch("");
                                setFilter("all");
                            }}
                        >
                            {t("organisations.manage.members.clear")}
                        </Button>
                    </li>
                )}
            </ul>
            {rest > 0 && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setShown((value) => value + STEP)}
                >
                    {t("organisations.manage.members.more", { count: Math.min(STEP, rest) })}
                </Button>
            )}
            {/* said out loud, or an owner without the right wonders where the buttons went */}
            {!rights.canEdit && (
                <p className="text-muted-foreground px-1 text-xs">
                    {t("organisations.manage.readOnly", {
                        permission: t("permissions.names.EDIT_USER"),
                    })}
                </p>
            )}
        </section>
    );
};
