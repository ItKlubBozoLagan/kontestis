import {
    AdminPermissionNames,
    AdminPermissions,
    type AdminUserListItem,
    hasAdminPermission,
} from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, KeyRound, ShieldCheck, UserRoundX } from "lucide-react";
import { hasPermission } from "permissio";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { userQueries, type UserSearchParams, useUpdateUserPermissions } from "@/api/users";
import { DataTable } from "@/components/common/DataTable";
import { UserAvatar } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
    Figures,
    FIRST_PAGE,
    formatCount,
    Mono,
    SearchField,
    USERS_PAGE_SIZE,
} from "@/features/admin/parts";
import { UserPermissionsDialog } from "@/features/admin/UserPermissionsDialog";
import { formatDate } from "@/lib/format";
import { snowflakeTime } from "@/lib/snowflake";
import { cn } from "@/lib/utils";

type Sort = UserSearchParams["sort"];

const SORTS: Sort[] = ["name", "email", "newest"];

const accountType = (user: AdminUserListItem) =>
    user.is_temporary ? "temporary" : user.is_edu ? "edu" : user.is_managed ? "managed" : "google";

const useDebounced = <T,>(value: T, delay = 300) => {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timeout = setTimeout(() => setDebounced(value), delay);

        return () => clearTimeout(timeout);
    }, [value, delay]);

    return debounced;
};

const chip = "flex h-5 w-fit shrink-0 items-center gap-1 rounded-full border px-2 text-[11px]";

const AdminChip = () => {
    const { t } = useTranslation();

    return (
        <span className={cn(chip, "border-bad/40 bg-bad/10 text-bad font-medium")}>
            <ShieldCheck className="size-3" />
            {t("admin.users.admin")}
        </span>
    );
};

/** What a user may do site-wide, short enough for a table cell: the first grant and a count. */
const Grants = ({ user }: { user: AdminUserListItem }) => {
    const { t } = useTranslation();
    const permissions = BigInt(user.permissions);

    if (hasPermission(permissions, AdminPermissions.ADMIN)) return <AdminChip />;

    const granted = AdminPermissionNames.filter((name) =>
        hasPermission(permissions, AdminPermissions[name])
    ).map((name) => t(`permissions.names.${name}`));

    if (granted.length === 0) return <span className="text-muted-foreground">–</span>;

    return (
        <span className="flex items-center gap-1.5" title={granted.join(", ")}>
            <span className={cn(chip, "text-muted-foreground")}>{granted[0]}</span>
            {granted.length > 1 && (
                <span className="text-muted-foreground font-mono text-xs">
                    +{granted.length - 1}
                </span>
            )}
        </span>
    );
};

const Identity = ({ user, own }: { user: AdminUserListItem; own: boolean }) => {
    const { t } = useTranslation();

    return (
        <div className="flex min-w-0 items-center gap-3">
            <UserAvatar name={user.full_name} src={user.picture_url} className="size-8" />
            <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{user.full_name}</span>
                    {own && (
                        <span className={cn(chip, "text-muted-foreground")}>
                            {t("admin.users.you")}
                        </span>
                    )}
                    {/* below `md` the permissions column is hidden: keep admins recognisable */}
                    {hasAdminPermission(BigInt(user.permissions), AdminPermissions.ADMIN) && (
                        <span className="md:hidden">
                            <AdminChip />
                        </span>
                    )}
                </span>
                <span className="text-muted-foreground truncate text-xs">{user.email}</span>
            </div>
        </div>
    );
};

const Pager = ({
    page,
    total,
    onPage,
}: {
    page: number;
    total: number;
    onPage: (page: number) => void;
}) => {
    const { t } = useTranslation();
    const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

    return (
        <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
            <span className="font-mono text-xs tabular-nums">
                {t("admin.users.showing", {
                    from: formatCount(Math.min(total, page * USERS_PAGE_SIZE + 1)),
                    to: formatCount(Math.min(total, (page + 1) * USERS_PAGE_SIZE)),
                    total: formatCount(total),
                })}
            </span>
            <span className="flex items-center gap-2">
                <span className="hidden sm:inline">
                    {t("common.page", { page: page + 1, pages })}
                </span>
                <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={page === 0}
                    onClick={() => onPage(page - 1)}
                    aria-label={t("common.previous")}
                >
                    <ChevronLeft />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={page + 1 >= pages}
                    onClick={() => onPage(page + 1)}
                    aria-label={t("common.next")}
                >
                    <ChevronRight />
                </Button>
            </span>
        </div>
    );
};

/**
 * Everyone with an account, searched and paged on the server. A row says who it is, how they
 * log in, since when, how active they are and what they may do site-wide; permissions are
 * edited in one dialog that spells out the change before it is saved.
 */
export const AdminUsersPage = () => {
    const { t } = useTranslation();
    const currentUser = useCurrentUser();
    const updatePermissions = useUpdateUserPermissions();
    const [searchInput, setSearchInput] = useState("");
    const search = useDebounced(searchInput.trim());
    const [sort, setSort] = useState<Sort>(FIRST_PAGE.sort);
    const [page, setPage] = useState(0);
    const [editing, setEditing] = useState<AdminUserListItem | null>(null);

    useEffect(() => setPage(0), [search, sort]);

    const { data, isPlaceholderData } = useQuery(
        userQueries.search({ ...FIRST_PAGE, search, page, sort })
    );
    // the unfiltered total, for the headline: the same query the layout keeps warm
    const { data: everyone } = useQuery(userQueries.search(FIRST_PAGE));

    const canEdit = hasAdminPermission(currentUser.permissions, AdminPermissions.EDIT_USER);

    // sorting is the server's job here: a column sort would only reorder the visible page
    const columns = useMemo<ColumnDef<AdminUserListItem>[]>(
        () => [
            {
                id: "user",
                header: t("admin.users.columns.user"),
                cell: ({ row }) => (
                    <Identity user={row.original} own={row.original.id === currentUser.id} />
                ),
            },
            {
                id: "type",
                header: t("admin.users.columns.type"),
                meta: { className: "hidden md:table-cell" },
                cell: ({ row }) => (
                    <span className={cn(chip, "text-muted-foreground")}>
                        {t(`admin.users.types.${accountType(row.original)}`)}
                    </span>
                ),
            },
            {
                id: "joined",
                header: t("admin.users.columns.joined"),
                meta: { className: "hidden lg:table-cell" },
                cell: ({ row }) => (
                    <Mono className="text-xs">{formatDate(snowflakeTime(row.original.id))}</Mono>
                ),
            },
            {
                accessorKey: "organisation_count",
                enableSorting: false,
                header: t("admin.users.columns.organisations"),
                meta: { className: "hidden sm:table-cell text-right" },
                cell: ({ getValue }) => <Mono>{getValue<number>()}</Mono>,
            },
            {
                accessorKey: "submission_count",
                enableSorting: false,
                header: t("admin.users.columns.submissions"),
                meta: { className: "hidden sm:table-cell text-right" },
                cell: ({ getValue }) => <Mono>{formatCount(getValue<number>())}</Mono>,
            },
            {
                id: "permissions",
                header: t("admin.users.columns.permissions"),
                meta: { className: "hidden md:table-cell" },
                cell: ({ row }) => <Grants user={row.original} />,
            },
            {
                id: "actions",
                header: "",
                meta: { className: "w-px text-right" },
                cell: ({ row: { original: user } }) =>
                    canEdit && user.id !== currentUser.id ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-foreground"
                            aria-label={t("admin.users.editPermissionsOf", {
                                name: user.full_name,
                            })}
                            onClick={() => setEditing(user)}
                        >
                            <KeyRound />
                            <span className="hidden xl:inline">
                                {t("admin.users.editPermissions")}
                            </span>
                        </Button>
                    ) : null,
            },
        ],
        [t, currentUser.id, canEdit]
    );

    return (
        <div className="flex w-full flex-col gap-5">
            <Figures
                items={[
                    {
                        label: t("admin.users.total"),
                        value: everyone ? formatCount(everyone.total) : "–",
                    },
                    ...(search && data
                        ? [{ label: t("admin.users.matching"), value: formatCount(data.total) }]
                        : []),
                ]}
            />
            <div className="flex flex-wrap items-center gap-2">
                <SearchField
                    value={searchInput}
                    onChange={setSearchInput}
                    placeholder={t("admin.users.search")}
                />
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={sort}
                    aria-label={t("admin.users.sort.label")}
                    onValueChange={(value) => value && setSort(value as Sort)}
                    className="sm:ml-auto"
                >
                    {SORTS.map((value) => (
                        <ToggleGroupItem key={value} value={value} className="px-3">
                            {t(`admin.users.sort.${value}`)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </div>
            {!data ? (
                <Skeleton className="h-[480px] w-full rounded-xl" />
            ) : data.items.length === 0 ? (
                <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
                    <UserRoundX className="size-8 opacity-50" />
                    <p className="text-sm">{t("admin.users.noMatch", { query: search })}</p>
                    <Button variant="outline" size="sm" onClick={() => setSearchInput("")}>
                        {t("admin.users.clear")}
                    </Button>
                </div>
            ) : (
                <>
                    <div className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
                        <DataTable
                            columns={columns}
                            data={data.items}
                            getRowId={(user) => user.id.toString()}
                        />
                    </div>
                    <Pager page={page} total={data.total} onPage={setPage} />
                </>
            )}
            <UserPermissionsDialog
                user={editing}
                canGrant={(bit) => hasAdminPermission(currentUser.permissions, bit)}
                onSave={(user, permissions) =>
                    updatePermissions.mutateAsync(
                        { userId: user.id, permissions },
                        { onSuccess: () => toast.success(t("admin.users.permissionsSaved")) }
                    )
                }
                onClose={() => setEditing(null)}
            />
        </div>
    );
};
