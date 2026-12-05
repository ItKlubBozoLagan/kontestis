import { Activity, House, Keyboard, Library, Settings2, Trophy } from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { Logo } from "@/components/common/Logo";
import { UserMenu } from "@/components/layout/UserMenu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";

export type Destination = {
    id: "home" | "contests" | "problems" | "management" | "admin";
    to: string;
    label: string;
    icon: ComponentType<{ className?: string }>;
    hint?: string;
};

/** The top-level destinations available to the viewer, shared by the rail and the tab bar. */
export const useDestinations = (temporary: boolean): Destination[] => {
    const { t } = useTranslation();
    const user = useCurrentUser();

    if (temporary) return [{ id: "home", to: "/", label: t("nav.contests"), icon: Trophy }];

    return [
        { id: "home", to: "/", label: t("nav.dashboard"), icon: House, hint: "G H" },
        { id: "contests", to: "/contests", label: t("nav.contests"), icon: Trophy, hint: "G C" },
        { id: "problems", to: "/problems", label: t("nav.problems"), icon: Library, hint: "G P" },
        {
            id: "management",
            to: "/management",
            label: t("nav.management"),
            icon: Settings2,
            hint: "G M",
        },
        ...(isAdmin(user)
            ? [{ id: "admin" as const, to: "/admin", label: t("nav.admin"), icon: Activity }]
            : []),
    ];
};

/** Which destination the current page belongs to. A contest arena always counts as contests. */
export const useActiveDestination = (): Destination["id"] | undefined => {
    const { pathname } = useLocation();
    const inArena = useUiStore((state) => state.arenaContestId !== null);
    const inWorkspace = useUiStore((state) => state.workspaceContestId !== null);

    if (pathname === "/") return "home";

    // a submission is the organiser's business when they opened it as staff
    if (pathname.startsWith("/submission")) return inWorkspace ? "management" : "contests";

    if (inArena || pathname.startsWith("/contest")) return "contests";

    if (pathname.startsWith("/problem")) return "problems";

    if (pathname.startsWith("/management") || pathname.startsWith("/review")) return "management";

    if (pathname.startsWith("/admin")) return "admin";

    return undefined;
};

/** Slim icon rail: the whole navigation in 56px, so content gets the rest of the screen. */
export const Rail = ({ temporary = false }: { temporary?: boolean }) => {
    const { t } = useTranslation();
    const destinations = useDestinations(temporary);
    const active = useActiveDestination();
    const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen);

    return (
        <nav
            aria-label={t("nav.menu")}
            className="bg-rail hidden w-14 shrink-0 flex-col items-center gap-1 border-r py-2.5 md:flex short:sticky short:top-0 short:h-svh"
        >
            <Link
                to="/"
                aria-label={t("common.appName")}
                className="focus-visible:ring-ring mb-2 rounded-full outline-none focus-visible:ring-2"
            >
                <Logo className="size-8" />
            </Link>
            {destinations.map((item) => (
                <Tooltip key={item.id}>
                    <TooltipTrigger asChild>
                        <Link
                            to={item.to}
                            aria-label={item.label}
                            aria-current={active === item.id ? "page" : undefined}
                            className={cn(
                                "focus-visible:ring-ring relative flex size-10 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2",
                                active === item.id
                                    ? "bg-accent text-primary"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                            )}
                        >
                            {active === item.id && (
                                <span className="bg-primary absolute top-2 bottom-2 -left-2 w-[3px] rounded-r-full" />
                            )}
                            <item.icon className="size-5" />
                        </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="flex items-center gap-2">
                        {item.label}
                        {item.hint && <span className="opacity-60">{item.hint}</span>}
                    </TooltipContent>
                </Tooltip>
            ))}
            <div className="mt-auto flex flex-col items-center gap-1">
                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            aria-label={t("shell.shortcuts.title")}
                            onClick={() => setShortcutsOpen(true)}
                            className="text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-ring flex size-10 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2"
                        >
                            <Keyboard className="size-5" />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="flex items-center gap-2">
                        {t("shell.shortcuts.title")}
                        <span className="opacity-60">?</span>
                    </TooltipContent>
                </Tooltip>
                <UserMenu temporary={temporary} />
            </div>
        </nav>
    );
};

/** Bottom tab bar: the rail's destinations within thumb reach on phones. */
export const MobileTabs = ({ temporary = false }: { temporary?: boolean }) => {
    const { t } = useTranslation();
    const destinations = useDestinations(temporary);
    const active = useActiveDestination();

    if (destinations.length < 2) return null;

    return (
        <nav
            aria-label={t("nav.menu")}
            className="bg-rail flex shrink-0 items-stretch border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        >
            {destinations.map((item) => (
                <Link
                    key={item.id}
                    to={item.to}
                    aria-current={active === item.id ? "page" : undefined}
                    className={cn(
                        "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium",
                        active === item.id ? "text-primary" : "text-muted-foreground"
                    )}
                >
                    <item.icon className="size-5" />
                    <span className="max-w-full truncate">{item.label}</span>
                </Link>
            ))}
        </nav>
    );
};
