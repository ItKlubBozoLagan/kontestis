import type { Organisation, OrganisationMember } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, LogOut, Search, Settings2, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";

import { useCurrentUser, useLogout } from "@/api/auth";
import { organisationQueries } from "@/api/organisations";
import { RankBadge } from "@/components/badges/RankBadge";
import { Logo } from "@/components/common/Logo";
import { JoinContestDialog } from "@/components/contest/JoinContestDialog";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { UserAvatar } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CreateOrganisationDialog } from "@/features/organisations/CreateOrganisationDialog";
import {
    canManageOrganisation,
    DEFAULT_ORGANISATION_ID,
    matchesSearch,
    memberRole,
    organisationHref,
} from "@/features/organisations/model";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { byRecency, useRecentOrganisations } from "@/features/organisations/recent";
import { usePageTitle } from "@/hooks/usePageTitle";
import { memberElo } from "@/lib/rank";
import { cn } from "@/lib/utils";
import { useOrganisationStore } from "@/stores/organisation";

/** Below this the whole list fits on screen and needs neither a search box nor a recent group. */
const SEARCH_THRESHOLD = 6;
const RECENT = 4;
/** Organisations a site admin can merely see are revealed this many at a time. */
const OTHERS_STEP = 30;

type Item = Organisation & { membership?: OrganisationMember };
type Group = { key: "recent" | "yours" | "others"; items: Item[] };

const isOwn = (item: Item) => !!item.membership || item.id === DEFAULT_ORGANISATION_ID;

/**
 * What the picker shows, in reading order: the organisations used lately, then the viewer's own,
 * then (site admins only) everybody else's. A short list is not split — it is simply ordered by
 * recency — and a search drops the recent group so every match is listed exactly once.
 */
const groupOrganisations = (items: Item[], recentIds: string[], query: string): Group[] => {
    const byName = items
        .filter((item) => !query || matchesSearch(item.name, query))
        .sort((a, b) => a.name.localeCompare(b.name));
    const split = !query && items.length > SEARCH_THRESHOLD;
    const recent = split
        ? byRecency(
              byName.filter((item) => recentIds.includes(item.id.toString())),
              recentIds
          ).slice(0, RECENT)
        : [];
    const rest = byName.filter((item) => !recent.includes(item));
    const own = rest.filter(isOwn);

    return [
        { key: "recent" as const, items: recent },
        { key: "yours" as const, items: split || query ? own : byRecency(own, recentIds) },
        { key: "others" as const, items: rest.filter((item) => !isOwn(item)) },
    ].filter((group) => group.items.length > 0);
};

const rowId = (item: Item) => `organisation-${item.id}`;

const Row = ({
    item,
    href,
    manageHref,
    current,
    active,
}: {
    item: Item;
    href: string;
    /** Set when the viewer may open the organisation's roster. */
    manageHref?: string;
    current: boolean;
    /** Highlighted by the arrow keys in the search box. */
    active: boolean;
}) => {
    const { t } = useTranslation();
    const meta =
        item.id === DEFAULT_ORGANISATION_ID
            ? t("organisations.select.public")
            : item.membership
            ? t(`organisations.roles.${memberRole(item.membership, item)}`)
            : t("organisations.select.notMember");

    return (
        <li
            id={rowId(item)}
            className={cn(
                "group hover:bg-muted/50 relative flex items-center gap-3 px-3 py-2.5 sm:px-4",
                // the keyboard's row: tinted, with an accent edge so it cannot be mistaken for hover
                active && "bg-accent/60 shadow-[inset_2px_0_0_var(--primary)]"
            )}
        >
            <OrganisationMark
                name={item.name}
                src={item.avatar_url || undefined}
                active={current}
            />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <Link
                    to={href}
                    replace
                    data-row
                    className="after:ring-ring truncate text-[15px] font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset"
                >
                    {item.name}
                </Link>
                <span className="text-muted-foreground truncate text-xs">{meta}</span>
            </span>
            {item.membership && (
                <RankBadge
                    elo={memberElo(item.membership)}
                    showElo
                    className="hidden sm:inline-flex"
                />
            )}
            {current && (
                <span className="border-primary/40 bg-primary/10 text-primary shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium">
                    {t("organisations.select.current")}
                </span>
            )}
            {manageHref && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Link
                            to={manageHref}
                            replace
                            aria-label={`${t("organisations.select.manage")} · ${item.name}`}
                            className="text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-ring relative z-10 flex size-8 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
                        >
                            <Settings2 className="size-4" />
                        </Link>
                    </TooltipTrigger>
                    <TooltipContent>{t("organisations.select.manage")}</TooltipContent>
                </Tooltip>
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </li>
    );
};

const SearchBox = ({
    value,
    onChange,
    onKeyDown,
}: {
    value: string;
    onChange: (value: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}) => {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);

    return (
        <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
            <Input
                ref={input}
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={onKeyDown}
                // a keyboard is what makes the picker fast; a phone would only get its view covered
                autoFocus={window.matchMedia("(pointer: fine)").matches}
                placeholder={t("organisations.select.search")}
                aria-label={t("organisations.select.search")}
                aria-controls={LIST_ID}
                // the browser's own clear button differs per engine; ours sits next to the key hints
                className="bg-card h-11 rounded-xl pr-11 pl-10 sm:pr-56 md:text-[15px] [&::-webkit-search-cancel-button]:hidden"
            />
            <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-2">
                {value && (
                    <button
                        type="button"
                        aria-label={t("organisations.select.clear")}
                        onClick={() => {
                            onChange("");
                            input.current?.focus();
                        }}
                        className="text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-ring flex size-7 items-center justify-center rounded-md outline-none focus-visible:ring-2"
                    >
                        <X className="size-4" />
                    </button>
                )}
                <span className="text-muted-foreground pointer-events-none hidden items-center gap-1.5 pr-1 text-xs sm:flex">
                    <kbd className="kbd">↑</kbd>
                    <kbd className="kbd">↓</kbd>
                    {t("organisations.select.keys.move")}
                    <kbd className="kbd ml-1.5">↵</kbd>
                    {t("organisations.select.keys.open")}
                </span>
            </span>
        </div>
    );
};

/** The picker's own slim header: the brand, who is signed in, language and the way out. */
const Masthead = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const logout = useLogout();

    return (
        <header className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2.5">
                <Logo className="size-8" />
                <span className="text-lg leading-none font-semibold tracking-tight">
                    {t("common.appName")}
                </span>
            </span>
            <span className="flex min-w-0 items-center gap-1.5">
                <span
                    className="mr-1 hidden min-w-0 items-center gap-2 text-sm sm:flex"
                    title={t("organisations.select.signedInAs", { name: user.full_name })}
                >
                    <UserAvatar name={user.full_name} src={user.picture_url} className="size-6" />
                    <span className="text-muted-foreground max-w-44 truncate">
                        {user.full_name}
                    </span>
                </span>
                <LanguageSwitcher />
                <Button variant="ghost" size="sm" onClick={logout}>
                    <LogOut />
                    {t("organisations.select.logout")}
                </Button>
            </span>
        </header>
    );
};

/** The picker's data: every organisation the viewer can enter, joined with their membership. */
const useItems = () => {
    const { data: organisations } = useSuspenseQuery(organisationQueries.all());
    const { data: memberships } = useSuspenseQuery(organisationQueries.selfMemberships());

    return useMemo(() => {
        const byOrganisation = new Map(
            memberships.map((it) => [it.organisation_id.toString(), it])
        );

        return {
            memberships,
            items: organisations.map(
                (organisation): Item => ({
                    ...organisation,
                    membership: byOrganisation.get(organisation.id.toString()),
                })
            ),
        };
    }, [organisations, memberships]);
};

const LIST_ID = "organisation-list";

/**
 * A list short enough to need no search box still takes the keyboard: its first organisation is
 * focused, so Enter opens it, and ↑/↓ walk the rows.
 */
const useRowKeys = (enabled: boolean) => {
    useEffect(() => {
        if (enabled && window.matchMedia("(pointer: fine)").matches)
            document.querySelector<HTMLElement>(`#${LIST_ID} [data-row]`)?.focus();
    }, [enabled]);

    return (event: KeyboardEvent<HTMLElement>) => {
        if (!enabled || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;

        const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
        const index = rows.indexOf(document.activeElement as HTMLElement);

        if (index === -1) return;

        event.preventDefault();
        rows[(index + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length].focus();
    };
};

/**
 * Where do you want to work? Shown right after login when nothing is selected yet and reachable
 * from the switcher. One organisation is one obvious row; sixty are a search box that takes the
 * keyboard at once — type a few letters, Enter — with the recently used ones on top. Every row
 * is a real link that carries the organisation in the address, so it can be opened in a new tab.
 */
export const OrganisationSelectPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const user = useCurrentUser();
    const organisationId = useOrganisationStore((state) => state.organisationId);
    const recentIds = useRecentOrganisations((state) => state.ids);
    const { items, memberships } = useItems();
    const [search, setSearch] = useState("");
    const [active, setActive] = useState<number | null>(null);
    const [othersShown, setOthersShown] = useState(OTHERS_STEP);

    usePageTitle(t("organisations.select.title"));

    const redirect = params.get("redirect");
    const query = search.trim();
    const searchable = items.length > SEARCH_THRESHOLD;
    const onRowKeyDown = useRowKeys(!searchable);
    const hrefOf = (item: Item) => organisationHref(item.id, redirect ?? "/");

    // Sent here automatically (`?redirect=`) with a single choice: take it, like the old
    // "skip organisation select" behaviour. Explicit visits from the switcher are left alone.
    const only = items.length === 1 ? items[0] : undefined;

    useEffect(() => {
        if (redirect !== null && only)
            navigate(organisationHref(only.id, redirect), { replace: true });
    }, [redirect, only, navigate]);

    const groups = useMemo(
        () =>
            groupOrganisations(items, recentIds, query).map((group) =>
                group.key === "others"
                    ? {
                          ...group,
                          total: group.items.length,
                          items: group.items.slice(0, othersShown),
                      }
                    : { ...group, total: group.items.length }
            ),
        [items, recentIds, query, othersShown]
    );
    const flat = groups.flatMap((group) => group.items);
    const activeItem = active === null ? undefined : flat[Math.min(active, flat.length - 1)];
    const activeId = activeItem && rowId(activeItem);

    useEffect(() => {
        if (activeId) document.querySelector(`#${activeId}`)?.scrollIntoView({ block: "nearest" });
    }, [activeId]);

    const step = (delta: number) =>
        setActive((index) =>
            flat.length === 0
                ? null
                : index === null
                ? delta > 0
                    ? 0
                    : flat.length - 1
                : (index + delta + flat.length) % flat.length
        );

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            step(event.key === "ArrowDown" ? 1 : -1);
        } else if (event.key === "Enter" && activeItem) {
            event.preventDefault();
            navigate(hrefOf(activeItem), { replace: true });
        } else if (event.key === "Escape" && search) {
            event.preventDefault();
            setSearch("");
            setActive(null);
        }
    };

    return (
        <div className="animate-rise flex w-full flex-col gap-6">
            <Masthead />

            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-2 sm:pt-6">
                <div className="flex min-w-0 flex-col gap-1">
                    <h1 className="text-3xl font-semibold tracking-tight">
                        {t("organisations.select.title")}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {t("organisations.select.description")}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <JoinContestDialog variant="outline" />
                    <CreateOrganisationDialog
                        variant="outline"
                        onCreated={(organisation) =>
                            navigate(
                                organisationHref(
                                    organisation.id,
                                    `/organisations/${organisation.id}`
                                ),
                                { replace: true }
                            )
                        }
                    />
                </div>
            </div>

            {searchable && (
                <SearchBox
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        // the best match is one Enter away as soon as something is typed
                        setActive(value.trim() ? 0 : null);
                    }}
                    onKeyDown={onKeyDown}
                />
            )}

            <div id={LIST_ID} onKeyDown={onRowKeyDown} className="flex flex-col gap-5">
                {groups.map((group) => (
                    <section key={group.key} className="flex flex-col gap-2">
                        <h2 className="eyebrow flex items-baseline gap-1.5 px-1">
                            {t(`organisations.select.${group.key}`)}
                            <span className="opacity-70">{group.total}</span>
                            {group.key === "others" && (
                                <span className="tracking-normal normal-case opacity-70">
                                    · {t("organisations.select.othersHint")}
                                </span>
                            )}
                        </h2>
                        <ul className="panel divide-y overflow-hidden">
                            {group.items.map((item) => (
                                <Row
                                    key={item.id.toString()}
                                    item={item}
                                    href={hrefOf(item)}
                                    manageHref={
                                        canManageOrganisation(item, user, memberships)
                                            ? organisationHref(item.id, `/organisations/${item.id}`)
                                            : undefined
                                    }
                                    current={item.id.toString() === organisationId}
                                    active={item === activeItem}
                                />
                            ))}
                        </ul>
                        {group.total > group.items.length && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground"
                                onClick={() => setOthersShown((shown) => shown + OTHERS_STEP)}
                            >
                                {t("organisations.select.more", {
                                    count: Math.min(OTHERS_STEP, group.total - group.items.length),
                                })}
                            </Button>
                        )}
                    </section>
                ))}

                {flat.length === 0 && query && (
                    <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center text-sm">
                        {t("organisations.select.noMatch", { query })}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearch("");
                                setActive(null);
                            }}
                        >
                            {t("organisations.select.clear")}
                        </Button>
                    </div>
                )}

                {items.length === 1 && (
                    <p className="text-muted-foreground px-1 text-sm">
                        {t("organisations.select.single")}
                    </p>
                )}
            </div>
        </div>
    );
};
