import { type RefObject, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation, useNavigate, useNavigationType } from "react-router";

import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { OfflineBar } from "@/components/shell/OfflineBar";
import { MobileTabs, Rail } from "@/components/shell/Rail";
import { ShortcutsDialog } from "@/components/shell/ShortcutsDialog";
import { TopBar } from "@/components/shell/TopBar";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";

const frame = "mx-auto flex w-full flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8";

/** How long to keep trying to restore a scroll position while the page is still loading. */
const RESTORE_FOR = 1500;

/**
 * Scroll behaviour of the content area across navigation. The window never scrolls here (so
 * the router's own scroll restoration has nothing to do): a new page starts at the top, while
 * Back and Forward return to where that history entry was left — the place in a long contest
 * list, for instance.
 */
const useScrollMemory = (main: RefObject<HTMLElement | null>) => {
    const { key, pathname } = useLocation();
    const navigationType = useNavigationType();
    const positions = useRef(new Map<string, number>());

    // remember the position of the entry on screen as it is scrolled
    useEffect(() => {
        const element = main.current;

        if (!element) return;

        const remember = () => positions.current.set(key, element.scrollTop || window.scrollY);

        element.addEventListener("scroll", remember, { passive: true });
        window.addEventListener("scroll", remember, { passive: true });

        return () => {
            element.removeEventListener("scroll", remember);
            window.removeEventListener("scroll", remember);
        };
    }, [key, main]);

    const previousPath = useRef<string | undefined>(undefined);

    useEffect(() => {
        const element = main.current;
        const samePage = previousPath.current === pathname;

        previousPath.current = pathname;

        // only the query string changed (a sheet opened, a filter was set): stay where we are
        if (navigationType !== "POP" && samePage) return;

        const target = navigationType === "POP" ? positions.current.get(key) ?? 0 : 0;
        // on very low viewports the document scrolls instead (see the `short:` classes below)
        const apply = () => {
            element?.scrollTo({ top: target });
            window.scrollTo({ top: target });
        };

        apply();

        if (target === 0) return;

        // the page's data may still be loading: keep trying until the content is tall enough
        const started = performance.now();
        let frame = requestAnimationFrame(function retry() {
            apply();

            const reached = Math.abs((element?.scrollTop || window.scrollY) - target) < 2;

            if (!reached && performance.now() - started < RESTORE_FOR)
                frame = requestAnimationFrame(retry);
        });

        return () => cancelAnimationFrame(frame);
    }, [key, pathname, navigationType, main]);
};

/**
 * The application frame: icon rail, search-first top bar and one scrolling content area. Pages
 * decide their own width — document pages sit in a `PageFrame`, the contest arena is full bleed.
 * On very low viewports (`short:` — landscape phones, 200–400% zoom) the frame lets go and the
 * whole document scrolls, so the fixed bars never leave a sliver for the content.
 */
export const AppShell = ({ temporary = false }: { temporary?: boolean }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const main = useRef<HTMLElement>(null);
    const setPaletteOpen = useUiStore((state) => state.setPaletteOpen);
    const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen);

    useHotkeys({
        "mod+k": (event) => {
            event.preventDefault();
            setPaletteOpen(!useUiStore.getState().paletteOpen);
        },
        "/": (event) => {
            event.preventDefault();
            setPaletteOpen(true);
        },
        "?": () => setShortcutsOpen(true),
        "g h": () => navigate("/"),
        ...(!temporary && {
            "g c": () => navigate("/contests"),
            "g p": () => navigate("/problems"),
            "g m": () => navigate("/management"),
            "g a": () => navigate("/account"),
        }),
    });

    useScrollMemory(main);

    return (
        <div className="bg-background flex h-svh overflow-hidden short:h-auto short:min-h-svh short:overflow-visible">
            <a
                href="#main"
                className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
                {t("shell.skip")}
            </a>
            <Rail temporary={temporary} />
            <div className="flex min-w-0 flex-1 flex-col short:min-h-svh">
                <TopBar temporary={temporary} />
                <OfflineBar />
                <main
                    ref={main}
                    id="main"
                    tabIndex={-1}
                    className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto outline-none short:overflow-x-clip short:overflow-y-visible"
                >
                    <AsyncBoundary
                        fallback={
                            <div className={cn(frame, "max-w-[1200px]")}>
                                <PageSkeleton />
                            </div>
                        }
                    >
                        <Outlet />
                    </AsyncBoundary>
                </main>
                <MobileTabs temporary={temporary} />
            </div>
            <CommandPalette temporary={temporary} />
            <ShortcutsDialog />
        </div>
    );
};

/** Centered, padded column for document-like pages (lists, forms, settings). */
export const PageFrame = ({ wide = false }: { wide?: boolean }) => (
    <div className={cn(frame, "flex-1", wide ? "max-w-[1400px]" : "max-w-[1200px]")}>
        <AsyncBoundary>
            <Outlet />
        </AsyncBoundary>
    </div>
);

/**
 * Frame for pages outside the workspace (organisation picker, AAI@EduHr callback): one centred
 * column on the dot grid. A page that brings its own full-screen layout — the guest pages'
 * `AuthLayout` — marks its root with `data-full-bleed`, and both wrappers dissolve
 * (`display: contents`) so that layout owns the whole viewport.
 */
export const CenteredShell = () => (
    <div className="dot-grid relative flex min-h-svh flex-col items-center px-4 py-10 has-[[data-full-bleed]]:contents sm:py-16">
        <main className="flex w-full max-w-3xl flex-col gap-6 has-[[data-full-bleed]]:contents">
            <AsyncBoundary>
                <Outlet />
            </AsyncBoundary>
        </main>
    </div>
);
