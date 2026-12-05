import type { OrganisationOverview } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { adminQueries } from "@/api/extra-admin";
import { DataTable } from "@/components/common/DataTable";
import { Figures, formatCount, Mono, SearchField, ShareBar } from "@/features/admin/parts";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { formatDate } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";

const manageHref = (organisation: OrganisationOverview) => `/organisations/${organisation.id}`;

/** A count with a bar showing how it compares to the largest in the column. */
const Sized = ({ value, max }: { value: number; max: number }) => (
    <span className="ml-auto flex w-16 flex-col items-end gap-1">
        <Mono>{formatCount(value)}</Mono>
        <ShareBar ratio={max > 0 ? value / max : 0} className="w-full" />
    </span>
);

/**
 * Every organisation on the site, with who owns it and how big it is. The bars under the
 * numbers make the few large schools and clubs stand out from the long tail of test
 * organisations; a row opens the organisation's members and settings.
 */
export const AdminOrganisationsPage = () => {
    const { t } = useTranslation();
    const { data: organisations } = useSuspenseQuery(adminQueries.organisationOverview());
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    const totals = useMemo(
        () => ({
            members: organisations.reduce((sum, it) => sum + it.member_count, 0),
            contests: organisations.reduce((sum, it) => sum + it.contest_count, 0),
            maxMembers: Math.max(0, ...organisations.map((it) => it.member_count)),
            maxContests: Math.max(0, ...organisations.map((it) => it.contest_count)),
        }),
        [organisations]
    );

    const visible = useMemo(
        () =>
            organisations.filter(
                (organisation) =>
                    !query ||
                    organisation.name.toLowerCase().includes(query) ||
                    organisation.owner_name?.toLowerCase().includes(query)
            ),
        [organisations, query]
    );

    const columns = useMemo<ColumnDef<OrganisationOverview>[]>(
        () => [
            {
                accessorKey: "name",
                header: t("admin.organisations.columns.name"),
                cell: ({ row: { original: organisation } }) => (
                    <div className="flex min-w-0 items-center gap-3">
                        <OrganisationMark
                            name={organisation.name}
                            src={organisation.avatar_url || undefined}
                            className="size-8 text-xs"
                        />
                        <div className="flex min-w-0 flex-col">
                            <span className="max-w-[50vw] truncate font-medium sm:max-w-80">
                                {organisation.name}
                            </span>
                            {/* the owner column is hidden on narrow screens */}
                            <span className="text-muted-foreground max-w-[50vw] truncate text-xs md:hidden">
                                {organisation.owner_name ?? t("admin.organisations.noOwner")}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: "owner_name",
                header: t("admin.organisations.columns.owner"),
                meta: { className: "hidden md:table-cell" },
                cell: ({ getValue }) => (
                    <span className="text-muted-foreground block max-w-56 truncate">
                        {getValue<string | null>() ?? t("admin.organisations.noOwner")}
                    </span>
                ),
            },
            {
                id: "created",
                accessorFn: (organisation) => snowflakeTime(organisation.id).getTime(),
                header: t("admin.organisations.columns.created"),
                meta: { className: "hidden lg:table-cell" },
                cell: ({ row }) => (
                    <Mono className="text-xs">{formatDate(snowflakeTime(row.original.id))}</Mono>
                ),
            },
            {
                accessorKey: "member_count",
                header: t("admin.organisations.columns.members"),
                meta: { className: "text-right" },
                cell: ({ getValue }) => (
                    <Sized value={getValue<number>()} max={totals.maxMembers} />
                ),
            },
            {
                accessorKey: "contest_count",
                header: t("admin.organisations.columns.contests"),
                meta: { className: "hidden sm:table-cell text-right" },
                cell: ({ getValue }) => (
                    <Sized value={getValue<number>()} max={totals.maxContests} />
                ),
            },
            {
                id: "open",
                header: "",
                enableSorting: false,
                meta: { className: "w-px" },
                cell: () => <ChevronRight className="text-muted-foreground size-4" />,
            },
        ],
        [t, totals]
    );

    return (
        <div className="flex w-full flex-col gap-5">
            <Figures
                items={[
                    {
                        label: t("admin.organisations.figures.organisations"),
                        value: formatCount(organisations.length),
                    },
                    {
                        label: t("admin.organisations.figures.memberships"),
                        value: formatCount(totals.members),
                    },
                    {
                        label: t("admin.organisations.figures.contests"),
                        value: formatCount(totals.contests),
                    },
                ]}
            />
            <SearchField
                value={search}
                onChange={setSearch}
                placeholder={t("admin.organisations.search")}
            />
            <DataTable
                columns={columns}
                data={visible}
                pageSize={25}
                initialSorting={[{ id: "member_count", desc: true }]}
                getRowId={(organisation) => organisation.id.toString()}
                rowHref={manageHref}
                empty={query ? t("common.noResults") : t("admin.organisations.empty")}
            />
        </div>
    );
};
