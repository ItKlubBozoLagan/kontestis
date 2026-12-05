import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type Language, LANGUAGES } from "@/i18n/i18n";
import { cn } from "@/lib/utils";

export const flagFor = (language: Language) =>
    `/country_flags/${language === "en" ? "gb" : language}.webp`;

/** The language the interface is actually shown in (the detected one may be unsupported). */
export const useLanguage = () => {
    const { i18n } = useTranslation();
    const current = LANGUAGES.find((language) => language === i18n.resolvedLanguage) ?? "en";

    return [current, (language: Language) => void i18n.changeLanguage(language)] as const;
};

export const Flag = ({ language, className }: { language: Language; className?: string }) => (
    <img
        src={flagFor(language)}
        alt=""
        className={cn("h-3 w-4 shrink-0 rounded-[2px] object-cover", className)}
    />
);

export const LanguageMenuItems = () => {
    const { t } = useTranslation();
    const [current, setLanguage] = useLanguage();

    return LANGUAGES.map((language) => (
        <DropdownMenuItem key={language} onSelect={() => setLanguage(language)}>
            <Flag language={language} />
            {t(`common.languages.${language}`)}
            {current === language && <Check className="ml-auto" />}
        </DropdownMenuItem>
    ));
};

/**
 * Language picker for pages outside the workspace (login, organisation picker). The trigger
 * shows the language in use — its flag and code — rather than a generic globe, so nobody has to
 * open it to learn which one that is.
 */
export const LanguageSwitcher = () => {
    const { t } = useTranslation();
    const [current] = useLanguage();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 px-2"
                    aria-label={`${t("common.language")}: ${t(`common.languages.${current}`)}`}
                >
                    <Flag language={current} />
                    <span className="font-mono text-xs font-medium uppercase">{current}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
                <LanguageMenuItems />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
