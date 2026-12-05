import type { Organisation, OrganisationMember } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, LayoutList, Users } from "lucide-react";
import { type ComponentType, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { organisationQueries } from "@/api/organisations";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    canManageOrganisation,
    DEFAULT_ORGANISATION_ID,
    matchesSearch,
} from "@/features/organisations/model";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { byRecency, useRecentOrganisations } from "@/features/organisations/recent";
import { useOrganisationStore } from "@/stores/organisation";

/** Below this the whole list fits at a glance and gets no "recent" group of its own. */
const SPLIT_THRESHOLD = 7;
const RECENT = 4;

/**
 * The list in reading order: the organisations used lately, then the viewer's own, then — for
 * site admins, who can enter all of them — everybody else's, so sixty strangers never bury the
 * five that matter.
 */
const groupOrganisations = (
    organisations: Organisation[],
    memberships: OrganisationMember[] | undefined,
    recentIds: string[]
) => {
    const joined = new Set(memberships?.map((it) => it.organisation_id.toString()));
    // until the memberships arrive nothing is called somebody else's
    const isOwn = (organisation: Organisation) =>
        !memberships ||
        organisation.id === DEFAULT_ORGANISATION_ID ||
        joined.has(organisation.id.toString());
    const byName = [...organisations].sort((a, b) => a.name.localeCompare(b.name));
    const recent =
        organisations.length > SPLIT_THRESHOLD
            ? byRecency(
                  byName.filter((it) => recentIds.includes(it.id.toString())),
                  recentIds
              ).slice(0, RECENT)
            : [];
    const rest = byName.filter((it) => !recent.includes(it));

    return {
        recent,
        yours: rest.filter(isOwn),
        others: rest.filter((it) => !isOwn(it)),
    };
};

const FooterLink = ({
    to,
    icon: Icon,
    label,
    onNavigate,
}: {
    to: string;
    icon: ComponentType<{ className?: string }>;
    label: string;
    onNavigate: () => void;
}) => (
    <Link
        to={to}
        onClick={onNavigate}
        className="hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none"
    >
        <Icon className="text-muted-foreground size-4 shrink-0" />
        {label}
    </Link>
);

/**
 * Where am I, and take me somewhere else: the current organisation in the top bar, opening a
 * searchable list with the recently used ones on top and the viewer's own before anybody
 * else's. Type, arrow and Enter — no mouse needed. The two ways onward (this organisation's
 * roster, the full picker) are pinned under the list, so they stay in sight however long it is;
 * Tab reaches them from the search box.
 */
export const OrganisationSwitcher = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const user = useCurrentUser();
    const [open, setOpen] = useState(false);
    const { organisationId, select } = useOrganisationStore();
    const recentIds = useRecentOrganisations((state) => state.ids);
    const { data: organisations = [] } = useQuery(organisationQueries.all());
    const { data: memberships } = useQuery(organisationQueries.selfMemberships());

    const current = organisations.find((it) => it.id.toString() === organisationId);

    const groups = useMemo(() => {
        const { recent, yours, others } = groupOrganisations(organisations, memberships, recentIds);

        return [
            { heading: t("nav.recentOrganisations"), items: recent },
            { heading: t("organisations.select.yours"), items: yours },
            { heading: t("organisations.select.others"), items: others },
        ].filter((group) => group.items.length > 0);
    }, [organisations, memberships, recentIds, t]);

    const close = () => setOpen(false);

    const item = (organisation: Organisation) => {
        const active = organisation.id.toString() === organisationId;

        return (
            <CommandItem
                key={organisation.id.toString()}
                value={`${organisation.name} ${organisation.id}`}
                onSelect={() => {
                    if (!active) select(organisation.id);

                    close();
                    navigate("/");
                }}
            >
                <OrganisationMark
                    name={organisation.name}
                    src={organisation.avatar_url || undefined}
                    active={active}
                    className="size-6 rounded-md text-[10px]"
                />
                <span className="truncate">{organisation.name}</span>
                {active && <Check className="text-primary ml-auto" />}
            </CommandItem>
        );
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={t("nav.switchOrganisation")}
                    className="bg-card hover:border-input focus-visible:ring-ring data-[state=open]:border-input flex h-8 max-w-52 items-center gap-2 rounded-lg border pr-2 pl-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2"
                >
                    <OrganisationMark
                        name={current?.name ?? ""}
                        src={current?.avatar_url || undefined}
                        className="size-6 rounded-md text-[10px]"
                    />
                    <span className="truncate">{current?.name ?? "…"}</span>
                    <ChevronsUpDown className="text-muted-foreground size-3.5 shrink-0" />
                </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 overflow-hidden rounded-xl p-0">
                <Command loop filter={(value, search) => (matchesSearch(value, search) ? 1 : 0)}>
                    <CommandInput placeholder={t("nav.searchOrganisations")} />
                    <CommandList className="max-h-[min(20rem,calc(100svh-14rem))]">
                        <CommandEmpty>{t("nav.noOrganisations")}</CommandEmpty>
                        {groups.map((group) => (
                            <CommandGroup key={group.heading} heading={group.heading}>
                                {group.items.map((organisation) => item(organisation))}
                            </CommandGroup>
                        ))}
                    </CommandList>
                    <div className="flex flex-col border-t p-1">
                        {current && canManageOrganisation(current, user, memberships ?? []) && (
                            <FooterLink
                                to={`/organisations/${current.id}`}
                                icon={Users}
                                label={t("nav.organisationMembers")}
                                onNavigate={close}
                            />
                        )}
                        <FooterLink
                            to="/organisations"
                            icon={LayoutList}
                            label={t("nav.manageOrganisations")}
                            onNavigate={close}
                        />
                    </div>
                </Command>
            </PopoverContent>
        </Popover>
    );
};
