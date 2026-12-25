import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, KeyRound, LogOut, Monitor, Moon, Sun, User } from "lucide-react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { type ReactNode, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCurrentUser, useLogout } from "@/api/auth";
import { organisationQueries, useCurrentOrganisationMembership } from "@/api/organisations";
import { RankBadge } from "@/components/badges/RankBadge";
import { Flag, useLanguage } from "@/components/layout/LanguageSwitcher";
import { type Theme, useTheme } from "@/components/theme/ThemeProvider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type Language, LANGUAGES } from "@/i18n/i18n";
import { memberElo } from "@/lib/rank";
import { cn } from "@/lib/utils";
import { useOrganisationStore } from "@/stores/organisation";
import { useSessionStore } from "@/stores/session";

export const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

export const UserAvatar = ({
    name,
    src,
    className,
    fallbackClassName,
}: {
    name: string;
    src?: string;
    className?: string;
    /** Sizes the initials when the avatar is not the default 32px. */
    fallbackClassName?: string;
}) => (
    <Avatar className={className}>
        <AvatarImage src={src} alt={name} referrerPolicy="no-referrer" />
        <AvatarFallback className={cn("font-medium", fallbackClassName)}>
            {initials(name)}
        </AvatarFallback>
    </Avatar>
);

const RAIL = "(min-width: 768px)";

/** Whether the rail is on screen: its menu opens sideways, the top bar's one drops down. */
const useRailVisible = () =>
    useSyncExternalStore(
        (listener) => {
            const query = window.matchMedia(RAIL);

            query.addEventListener("change", listener);

            return () => query.removeEventListener("change", listener);
        },
        () => window.matchMedia(RAIL).matches
    );

type Segment<T extends string> = { value: T; label: string; content: ReactNode };

/**
 * A setting with a handful of values, switched in place: the menu stays open so the effect is
 * seen at once. Still a radio group of menu items, so the arrow keys and Enter work as usual.
 */
const Segments = <T extends string>({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: Segment<T>[];
}) => (
    <div className="flex items-center justify-between gap-3 py-1 pr-1 pl-2">
        <span className="text-muted-foreground text-sm">{label}</span>
        <DropdownMenuPrimitive.RadioGroup
            aria-label={label}
            value={value}
            onValueChange={(next) => onChange(next as T)}
            className="bg-muted flex gap-0.5 rounded-lg p-0.5"
        >
            {options.map((option) => (
                <DropdownMenuPrimitive.RadioItem
                    key={option.value}
                    value={option.value}
                    aria-label={option.label}
                    title={option.label}
                    onSelect={(event) => event.preventDefault()}
                    className="text-muted-foreground data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[highlighted]:ring-ring/60 flex h-7 min-w-8 cursor-default items-center justify-center gap-1.5 rounded-md px-2 font-mono text-xs font-medium uppercase outline-none select-none data-[highlighted]:ring-2 data-[state=checked]:shadow-xs [&_svg]:size-4"
                >
                    {option.content}
                </DropdownMenuPrimitive.RadioItem>
            ))}
        </DropdownMenuPrimitive.RadioGroup>
    </div>
);

const THEMES: { value: Theme; icon: typeof Sun }[] = [
    { value: "light", icon: Sun },
    { value: "dark", icon: Moon },
    { value: "system", icon: Monitor },
];

/** Who is signed in, and their standing in the organisation they are working in. */
const Identity = ({ temporary }: { temporary: boolean }) => {
    const user = useCurrentUser();
    const { data: membership } = useCurrentOrganisationMembership();

    return (
        <div className="flex items-start gap-2.5 px-3 py-3">
            <UserAvatar name={user.full_name} src={user.picture_url} className="size-9" />
            {/* the rank sits under the name, so neither it nor a long email is cut short */}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-sm font-medium">{user.full_name}</span>
                    <span className="text-muted-foreground truncate text-xs">{user.email}</span>
                </div>
                {!temporary && membership && (
                    <RankBadge elo={memberElo(membership)} showElo className="w-fit" />
                )}
            </div>
        </div>
    );
};

/** The profile and the way to another organisation; contest-day accounts have neither. */
const Destinations = () => {
    const { t } = useTranslation();
    const organisationId = useOrganisationStore((state) => state.organisationId);
    const { data: organisations } = useQuery(organisationQueries.all());
    const current = organisations?.find((it) => it.id.toString() === organisationId);

    return (
        <>
            <DropdownMenuItem asChild>
                <Link to="/account">
                    <User />
                    {t("nav.account")}
                    <span className="ml-auto flex items-center gap-1">
                        <kbd className="kbd">G</kbd>
                        <kbd className="kbd">A</kbd>
                    </span>
                </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
                <Link to="/organisations">
                    <ArrowLeftRight />
                    <span className="shrink-0">{t("nav.switchOrganisation")}</span>
                    <span className="text-muted-foreground ml-auto min-w-0 truncate pl-2 text-xs">
                        {current?.name}
                    </span>
                </Link>
            </DropdownMenuItem>
        </>
    );
};

/**
 * Everything about "me" behind the avatar: who is signed in and how they rank here, the way to
 * the profile and to another organisation, and the two preferences people actually change —
 * theme and language — switched in place instead of hidden in submenus. The trigger stays a
 * compact avatar because it lives at the foot of the rail and, on phones, in the top bar.
 */
export const UserMenu = ({ temporary = false }: { temporary?: boolean }) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const logout = useLogout();
    const { theme, setTheme } = useTheme();
    const [language, setLanguage] = useLanguage();
    const railVisible = useRailVisible();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={user.full_name}
                    className="hover:bg-secondary focus-visible:ring-ring data-[state=open]:bg-secondary flex size-9 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
                >
                    <UserAvatar name={user.full_name} src={user.picture_url} className="size-8" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side={railVisible ? "right" : "bottom"}
                align="end"
                sideOffset={8}
                collisionPadding={8}
                className="w-[min(18rem,calc(100vw-1rem))] rounded-xl p-0"
            >
                <Identity temporary={temporary} />
                <DropdownMenuSeparator className="mx-0 my-0" />
                <div className="flex flex-col p-1">
                    {!temporary && <Destinations />}
                    <Segments
                        label={t("common.theme.label")}
                        value={theme}
                        onChange={setTheme}
                        options={THEMES.map(({ value, icon: Icon }) => ({
                            value,
                            label: t(`common.theme.${value}`),
                            content: <Icon />,
                        }))}
                    />
                    <Segments<Language>
                        label={t("common.language")}
                        value={language}
                        onChange={setLanguage}
                        options={LANGUAGES.map((value) => ({
                            value,
                            label: t(`common.languages.${value}`),
                            content: (
                                <>
                                    <Flag language={value} />
                                    {value}
                                </>
                            ),
                        }))}
                    />
                    {import.meta.env.DEV && (
                        <DropdownMenuItem
                            onSelect={() =>
                                navigator.clipboard.writeText(
                                    useSessionStore.getState().token ?? ""
                                )
                            }
                        >
                            <KeyRound />
                            {t("nav.copyToken")}
                        </DropdownMenuItem>
                    )}
                </div>
                <DropdownMenuSeparator className="mx-0 my-0" />
                <div className="p-1">
                    <DropdownMenuItem variant="destructive" onSelect={logout}>
                        <LogOut />
                        {t("nav.logout")}
                    </DropdownMenuItem>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
