import { useQuery } from "@tanstack/react-query";
import { Activity, Building2, Mail, Megaphone, ShieldAlert, Trophy, Users } from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation, useNavigate } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { adminQueries } from "@/api/extra-admin";
import { userQueries } from "@/api/users";
import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { EmptyState } from "@/components/common/EmptyState";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
    cpuPercent,
    levelDot,
    memoryPercent,
    systemLevel,
    useSystemMetrics,
} from "@/features/admin/metrics";
import { FIRST_PAGE, formatCount } from "@/features/admin/parts";
import { useHotkeys } from "@/hooks/useHotkeys";
import { usePageTitle } from "@/hooks/usePageTitle";
import { isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type SectionPath = "overview" | "users" | "contests" | "organisations" | "alerts" | "mail";

type Section = {
    path: SectionPath;
    icon: ComponentType<{ className?: string }>;
    /** Reaches every user at once: set apart from the sections that only look. */
    broadcast?: boolean;
};

const sections: Section[] = [
    { path: "overview", icon: Activity },
    { path: "users", icon: Users },
    { path: "contests", icon: Trophy },
    { path: "organisations", icon: Building2 },
    { path: "alerts", icon: Megaphone, broadcast: true },
    { path: "mail", icon: Mail, broadcast: true },
];

const BASE = "/admin";
// slow enough to leave running on every tab; the overview polls faster while it is open
const PULSE_MS = 5000;

const SectionTab = ({
    section,
    active,
    label,
    hotkey,
    count,
}: {
    section: Section;
    active: boolean;
    label: string;
    hotkey: string;
    /** How much is in this section: shown as a quiet number. */
    count?: number;
}) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Link
                to={`${BASE}/${section.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                    "focus-visible:ring-ring relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2",
                    active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
            >
                <section.icon className="size-4" />
                <span className={cn(!active && "hidden sm:inline")}>{label}</span>
                {count !== undefined && (
                    <span className="hidden font-mono text-[11px] font-normal tabular-nums opacity-60 md:inline">
                        {formatCount(count)}
                    </span>
                )}
            </Link>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
            {label}
            <kbd className="kbd">{hotkey}</kbd>
        </TooltipContent>
    </Tooltip>
);

/**
 * The machine's state in one glance, on every admin tab: an operator sending mail or editing
 * permissions should still notice the server running hot. Opens the overview.
 */
const SystemPulse = () => {
    const { t } = useTranslation();
    const { data: metrics, isError } = useSystemMetrics(PULSE_MS);
    const level = metrics ? systemLevel(metrics) : undefined;
    const fallback = isError ? "unavailable" : "checking";

    return (
        <Link
            to={`${BASE}/overview`}
            className="panel hover:bg-muted/50 focus-visible:ring-ring flex h-9 items-center gap-2.5 px-3 text-xs outline-none focus-visible:ring-2"
        >
            <span
                className={cn(
                    "size-2 shrink-0 rounded-full",
                    level ? levelDot[level] : isError ? "bg-bad" : "bg-muted-foreground/40",
                    level && "animate-breathe"
                )}
            />
            <span className="font-medium">{t(`admin.health.${level ?? fallback}`)}</span>
            {metrics && (
                <span className="text-muted-foreground font-mono tabular-nums">
                    {t("admin.health.reading", {
                        cpu: cpuPercent(metrics).toFixed(0),
                        memory: memoryPercent(metrics).toFixed(0),
                    })}
                </span>
            )}
        </Link>
    );
};

/**
 * The site operator's console. One header for the whole area — what this is, whether the
 * machine is healthy, and every section one click or one digit away with how much is in it —
 * above the section pages. The tabs stay in view while a long table scrolls.
 */
export const AdminLayout = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const allowed = isAdmin(user);

    // the same queries the section pages read, so the counts cost nothing extra once visited
    const { data: users } = useQuery({ ...userQueries.search(FIRST_PAGE), enabled: allowed });
    const { data: contests } = useQuery({ ...contestQueries.adminAll(), enabled: allowed });
    const { data: organisations } = useQuery({
        ...adminQueries.organisationOverview(),
        enabled: allowed,
    });

    const current = sections.findIndex((section) => pathname.startsWith(`${BASE}/${section.path}`));
    const step = (delta: number) =>
        navigate(
            `${BASE}/${
                sections[(Math.max(current, 0) + delta + sections.length) % sections.length].path
            }`
        );

    usePageTitle(
        current === -1
            ? t("admin.title")
            : `${t(`admin.routes.${sections[current].path}`)} · ${t("admin.title")}`
    );

    useHotkeys(
        {
            ...Object.fromEntries(
                sections.map((section, index) => [
                    String(index + 1),
                    () => navigate(`${BASE}/${section.path}`),
                ])
            ),
            "]": () => step(1),
            "[": () => step(-1),
        },
        allowed
    );

    if (!allowed)
        return (
            <EmptyState
                icon={ShieldAlert}
                title={t("errors.forbidden")}
                description={t("admin.forbidden")}
            />
        );

    const counts: Partial<Record<SectionPath, number>> = {
        users: users?.total,
        contests: contests?.length,
        organisations: organisations?.length,
    };

    return (
        <div className="flex w-full flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <h1 className="text-3xl font-semibold tracking-tight">{t("admin.title")}</h1>
                    <p className="text-muted-foreground text-sm">{t("admin.description")}</p>
                </div>
                <SystemPulse />
            </header>
            <nav
                aria-label={t("admin.title")}
                className="bg-background/85 sticky top-0 z-20 -mx-4 -my-2 flex items-center gap-1 overflow-x-auto border-b px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8"
            >
                {sections.map((section, index) => (
                    <span key={section.path} className="flex shrink-0 items-center gap-1">
                        {section.broadcast && !sections[index - 1]?.broadcast && (
                            <span className="bg-border mx-1 h-5 w-px shrink-0" />
                        )}
                        <SectionTab
                            section={section}
                            active={index === current}
                            label={t(`admin.routes.${section.path}`)}
                            hotkey={String(index + 1)}
                            count={counts[section.path]}
                        />
                    </span>
                ))}
            </nav>
            <AsyncBoundary>
                <Outlet />
            </AsyncBoundary>
        </div>
    );
};
