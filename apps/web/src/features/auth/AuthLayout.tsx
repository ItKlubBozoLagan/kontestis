import { KeyRound, LayoutGrid, Moon, Sun, Zap } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";

import { Logo } from "@/components/common/Logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Button } from "@/components/ui/button";
import { ArenaDemo } from "@/features/auth/ArenaDemo";

/**
 * A link to another guest page that keeps `?redirect=`, so a deep link survives the visitor
 * choosing a different way to log in (register first, or use a contest-day account).
 */
export const useGuestLink = () => {
    const [params] = useSearchParams();
    const redirect = params.get("redirect");

    return (pathname: string) => ({
        pathname,
        search: redirect ? `?redirect=${encodeURIComponent(redirect)}` : "",
    });
};

const Wordmark = () => {
    const { t } = useTranslation();

    return (
        <span className="flex items-center gap-2.5">
            <Logo className="size-8" />
            <span className="text-lg leading-none font-semibold tracking-tight">
                {t("common.appName")}
            </span>
        </span>
    );
};

const Fact = ({
    icon: Icon,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    children: ReactNode;
}) => (
    <li className="flex items-start gap-2.5">
        <Icon className="text-foreground/70 mt-0.5 size-4 shrink-0" />
        <span>{children}</span>
    </li>
);

/** The brand half of the split screen: what Kontestis is, shown rather than described. */
const BrandPanel = () => {
    const { t } = useTranslation();

    return (
        <aside className="bg-rail relative hidden overflow-hidden border-r lg:block">
            <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(120%_90%_at_0%_0%,black,transparent_75%)]" />
            <div className="sticky top-0 mx-auto flex h-svh w-full max-w-[840px] flex-col justify-between gap-8 p-10 xl:p-14">
                <Wordmark />
                <div className="flex flex-col gap-8">
                    <div className="flex flex-col gap-4">
                        <h2 className="max-w-[16ch] text-4xl leading-[1.05] font-semibold tracking-tight text-balance xl:text-5xl">
                            {t("auth.brand.headline")}
                        </h2>
                        <p className="text-muted-foreground max-w-[52ch] text-base leading-relaxed">
                            {t("auth.brand.lead")}
                        </p>
                    </div>
                    <ArenaDemo />
                </div>
                <ul className="text-muted-foreground grid gap-x-8 gap-y-2.5 text-sm xl:grid-cols-3">
                    <Fact icon={Zap}>{t("auth.brand.facts.verdicts")}</Fact>
                    <Fact icon={LayoutGrid}>{t("auth.brand.facts.formats")}</Fact>
                    <Fact icon={KeyRound}>{t("auth.brand.facts.access")}</Fact>
                </ul>
            </div>
        </aside>
    );
};

const ThemeToggle = () => {
    const { t } = useTranslation();
    const { resolvedTheme, setTheme } = useTheme();

    return (
        <Button
            variant="outline"
            size="sm"
            aria-label={t("common.theme.label")}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
        </Button>
    );
};

type Props = {
    /** Small label above the title, for pages that need to say who they are for. */
    eyebrow?: ReactNode;
    title: ReactNode;
    description?: ReactNode;
    children: ReactNode;
    /** Secondary way out, below the form ("New here? Create an account"). */
    footer?: ReactNode;
    /** On phones, introduce the product below the form (the brand half is hidden there). */
    showcase?: boolean;
};

/**
 * The front door: a split screen whose left half shows the product at work and whose right
 * half is the form, nothing else. On phones only the form remains, top-aligned so the fields
 * stay put when the keyboard opens. The root is marked `data-full-bleed` so the centred frame
 * it is routed under (`CenteredShell`) steps aside.
 */
export const AuthLayout = ({
    eyebrow,
    title,
    description,
    children,
    footer,
    showcase = true,
}: Props) => {
    const { t } = useTranslation();

    return (
        <div
            data-full-bleed
            className="bg-background grid min-h-svh w-full lg:grid-cols-[minmax(0,1fr)_minmax(440px,520px)]"
        >
            <BrandPanel />
            <div className="relative flex min-h-svh min-w-0 flex-col">
                <div className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-56 [mask-image:linear-gradient(black,transparent)] lg:hidden" />
                <header className="relative flex h-16 shrink-0 items-center justify-between gap-3 px-5 sm:px-8">
                    <span className="lg:invisible">
                        <Wordmark />
                    </span>
                    <span className="flex items-center gap-1.5">
                        <ThemeToggle />
                        <LanguageSwitcher />
                    </span>
                </header>
                <div className="relative flex flex-1 flex-col px-5 pt-6 pb-12 sm:px-8 lg:justify-center lg:pt-0 lg:pb-24">
                    <div className="animate-rise mx-auto flex w-full max-w-[400px] flex-col gap-6">
                        <div className="flex flex-col gap-1.5">
                            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                            {description && (
                                <p className="text-muted-foreground text-[15px] leading-relaxed">
                                    {description}
                                </p>
                            )}
                        </div>
                        {children}
                        {footer && <div className="text-muted-foreground text-sm">{footer}</div>}
                        {showcase && (
                            <div className="mt-2 flex flex-col gap-4 border-t pt-7 lg:hidden">
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    {t("auth.brand.lead")}
                                </p>
                                <ArenaDemo />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
