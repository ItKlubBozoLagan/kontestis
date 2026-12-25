import type { Organisation, OrganisationMember } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { organisationQueries } from "@/api/organisations";
import { RankBadge } from "@/components/badges/RankBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { memberRole, organisationHref } from "@/features/organisations/model";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { byRecency, useRecentOrganisations } from "@/features/organisations/recent";
import { memberElo } from "@/lib/rank";
import { cn } from "@/lib/utils";
import { useOrganisationStore } from "@/stores/organisation";

const SHOWN = 6;

const row = "flex items-center gap-3 px-3 py-2.5";

const Entry = ({
    organisation,
    membership,
    current,
}: {
    organisation: Organisation;
    membership: OrganisationMember;
    current: boolean;
}) => {
    const { t } = useTranslation();
    const role = memberRole(membership, organisation);

    const body = (
        <>
            <OrganisationMark
                name={organisation.name}
                src={organisation.avatar_url || undefined}
                active={current}
                className="size-8 text-xs"
            />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate text-sm font-medium">{organisation.name}</span>
                <span className="text-muted-foreground truncate text-xs">
                    {current
                        ? t("account.organisations.current")
                        : t(`organisations.roles.${role}`)}
                </span>
            </span>
            <RankBadge elo={memberElo(membership)} showElo />
        </>
    );

    if (current)
        return (
            <li aria-current="true" className={cn(row, "bg-accent/50")}>
                {body}
            </li>
        );

    return (
        <li>
            <Link
                to={organisationHref(organisation.id, "/account")}
                aria-label={t("account.organisations.switchTo", { name: organisation.name })}
                className={cn(
                    row,
                    "hover:bg-muted/50 focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset"
                )}
            >
                {body}
            </Link>
        </li>
    );
};

/**
 * A rating belongs to an organisation, so somebody in three of them has three. This lists the
 * viewer's organisations with their standing in each — the current one first, then the ones
 * used most recently — and a row switches there without leaving the profile.
 */
export const OrganisationRatings = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const organisationId = useOrganisationStore((state) => state.organisationId);
    const recentIds = useRecentOrganisations((state) => state.ids);
    const { data: organisations } = useQuery(organisationQueries.all());
    const { data: memberships } = useQuery(organisationQueries.selfMemberships());

    const mine = useMemo(() => {
        const byOrganisation = new Map(
            (memberships ?? []).map((it) => [it.organisation_id.toString(), it])
        );
        const joined = (organisations ?? [])
            .map((organisation) => ({
                organisation,
                membership: byOrganisation.get(organisation.id.toString()),
            }))
            .filter(
                (it): it is { organisation: Organisation; membership: OrganisationMember } =>
                    !!it.membership
            )
            .sort((a, b) => a.organisation.name.localeCompare(b.organisation.name));
        const order = byRecency(
            joined.map((it) => it.organisation),
            organisationId ? [organisationId, ...recentIds] : recentIds
        );

        return order.map((organisation) => joined.find((it) => it.organisation === organisation)!);
    }, [organisations, memberships, organisationId, recentIds]);

    return (
        <section className={cn("flex min-w-0 flex-col gap-2", className)}>
            <div className="flex items-center justify-between px-1">
                <h2 className="eyebrow">
                    {t("account.organisations.title")}
                    {mine.length > 0 && <span className="ml-1.5 opacity-70">{mine.length}</span>}
                </h2>
                <Link
                    to="/organisations"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("account.organisations.all")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </div>
            {!organisations || !memberships ? (
                <Skeleton className="h-40 w-full rounded-xl" />
            ) : (
                <ul className="panel divide-y overflow-hidden">
                    {mine.slice(0, SHOWN).map(({ organisation, membership }) => (
                        <Entry
                            key={organisation.id.toString()}
                            organisation={organisation}
                            membership={membership}
                            current={organisation.id.toString() === organisationId}
                        />
                    ))}
                    <li className="text-muted-foreground px-3 py-2.5 text-xs">
                        {t("account.organisations.hint")}
                    </li>
                </ul>
            )}
        </section>
    );
};
