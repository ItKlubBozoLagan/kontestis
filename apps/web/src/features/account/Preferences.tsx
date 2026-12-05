import { Monitor, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Flag, useLanguage } from "@/components/layout/LanguageSwitcher";
import { type Theme, useTheme } from "@/components/theme/ThemeProvider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Language, LANGUAGES } from "@/i18n/i18n";
import { cn } from "@/lib/utils";

const THEMES = [
    { value: "light", icon: Sun },
    { value: "dark", icon: Moon },
    { value: "system", icon: Monitor },
] as const;

const Setting = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <span className="text-sm">{label}</span>
        {children}
    </div>
);

/**
 * The two things people change about the interface, theme and language. They also sit in the
 * avatar menu; here they are where somebody looking for "settings" expects them.
 */
export const Preferences = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const { theme, setTheme } = useTheme();
    const [language, setLanguage] = useLanguage();

    return (
        <section className={cn("panel flex min-w-0 flex-col", className)}>
            <header className="px-4 pt-3.5">
                <h2 className="eyebrow">{t("account.preferences.title")}</h2>
            </header>
            <div className="flex flex-col gap-3 px-4 pt-3 pb-4">
                <Setting label={t("common.theme.label")}>
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={theme}
                        aria-label={t("common.theme.label")}
                        onValueChange={(value) => value && setTheme(value as Theme)}
                    >
                        {THEMES.map(({ value, icon: Icon }) => (
                            <ToggleGroupItem
                                key={value}
                                value={value}
                                aria-label={t(`common.theme.${value}`)}
                                title={t(`common.theme.${value}`)}
                                className="px-2.5"
                            >
                                <Icon />
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                </Setting>
                <Setting label={t("common.language")}>
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={language}
                        aria-label={t("common.language")}
                        onValueChange={(value) => value && setLanguage(value as Language)}
                    >
                        {LANGUAGES.map((value) => (
                            <ToggleGroupItem key={value} value={value} className="gap-1.5 px-2.5">
                                <Flag language={value} />
                                {t(`common.languages.${value}`)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                </Setting>
            </div>
        </section>
    );
};
