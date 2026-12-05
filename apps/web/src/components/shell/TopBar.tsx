import { useIsMutating } from "@tanstack/react-query";
import { LoaderCircle, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Logo } from "@/components/common/Logo";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { OrganisationSwitcher } from "@/components/layout/OrganisationSwitcher";
import { UserMenu } from "@/components/layout/UserMenu";
import { LivePill } from "@/components/shell/LivePill";
import { modKey } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";

const MutationIndicator = () => {
    const mutating = useIsMutating();

    return (
        <LoaderCircle
            aria-hidden
            className={cn(
                "text-muted-foreground size-4 animate-spin transition-opacity",
                mutating > 0 ? "opacity-100" : "opacity-0"
            )}
        />
    );
};

/** Search-first top bar: the command palette trigger, the live contest and account controls. */
export const TopBar = ({ temporary = false }: { temporary?: boolean }) => {
    const { t } = useTranslation();
    const setPaletteOpen = useUiStore((state) => state.setPaletteOpen);

    return (
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
            <Link to="/" className="shrink-0 md:hidden" aria-label={t("common.appName")}>
                <Logo className="size-7" />
            </Link>
            <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="bg-card text-muted-foreground hover:border-input hover:text-foreground focus-visible:ring-ring flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border px-2.5 text-sm transition-colors outline-none focus-visible:ring-2 sm:max-w-80"
            >
                <Search className="size-4 shrink-0" />
                <span className="truncate">{t("shell.palette.trigger")}</span>
                <span className="ml-auto hidden items-center gap-1 sm:flex">
                    <kbd className="kbd">{modKey()}</kbd>
                    <kbd className="kbd">K</kbd>
                </span>
            </button>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <MutationIndicator />
                <LivePill />
                {!temporary && <NotificationBell />}
                {!temporary && (
                    <div className="hidden sm:block">
                        <OrganisationSwitcher />
                    </div>
                )}
                <div className="md:hidden">
                    <UserMenu temporary={temporary} />
                </div>
            </div>
        </header>
    );
};
