import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
    ArrowRight,
    IdCard,
    LoaderCircle,
    ShieldCheck,
    Unplug,
    Users,
    WifiOff,
} from "lucide-react";
import { type ComponentType, type ReactNode, useMemo } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { oauthQueries, useOAuthAuthorize } from "@/api/oauth";
import { Logo } from "@/components/common/Logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { UserAvatar } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice } from "@/features/auth/Notice";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session";

type IconType = ComponentType<{ className?: string }>;

const pad = "px-5 sm:px-6";

/** The page around the card: whose page this is and its language, nothing to wander off to. */
const Frame = ({ children }: { children: ReactNode }) => {
    const { t } = useTranslation();

    return (
        <div className="animate-rise mx-auto flex w-full max-w-md flex-col gap-5 sm:mt-[6vh]">
            <header className="flex items-center justify-between gap-3 px-1">
                <span className="flex items-center gap-2.5">
                    <Logo className="size-7" />
                    <span className="text-base leading-none font-semibold tracking-tight">
                        {t("common.appName")}
                    </span>
                </span>
                <LanguageSwitcher />
            </header>
            {children}
        </div>
    );
};

/**
 * Kontestis handing the visitor over to the application: the two marks and the line between
 * them, which shimmers like a submission being judged while the hand-over is under way.
 */
const Handshake = ({ client, busy }: { client: string; busy: boolean }) => (
    <div aria-hidden className="flex items-center gap-2.5">
        <Logo className="size-11" />
        <span className="text-muted-foreground flex items-center">
            <span className={cn("h-0.5 w-10 rounded-full", busy ? "scanline" : "bg-input")} />
            <ArrowRight className="-ml-1.5 size-4" />
        </span>
        <OrganisationMark name={client} active className="size-11 text-base" />
    </div>
);

const Share = ({
    icon: Icon,
    safe,
    children,
}: {
    icon: IconType;
    safe?: boolean;
    children: ReactNode;
}) => (
    <li className="flex items-start gap-2.5">
        <Icon
            className={cn("mt-0.5 size-4 shrink-0", safe ? "text-ok" : "text-muted-foreground")}
        />
        <span className={cn("min-w-0", safe && "text-muted-foreground")}>{children}</span>
    </li>
);

/** A request that cannot be shown as a consent screen, and the way out of it. */
const Problem = ({
    icon: Icon,
    title,
    description,
    onRetry,
}: {
    icon: IconType;
    title: string;
    description: string;
    /** Set when asking again may help; otherwise the way out is back to the application. */
    onRetry?: () => void;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    // a link opened in a fresh tab has no application behind it to go back to
    const canGoBack = !onRetry && window.history.length > 1;

    return (
        <section
            role="alert"
            className="panel flex flex-col items-center gap-5 px-6 py-10 text-center"
        >
            <span className="bg-bad/10 text-bad flex size-12 items-center justify-center rounded-xl">
                <Icon className="size-6" />
            </span>
            <div className="flex flex-col gap-1.5">
                <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
                <p className="text-muted-foreground mx-auto max-w-xs text-sm">{description}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                {onRetry && <Button onClick={onRetry}>{t("errors.retry")}</Button>}
                {canGoBack && <Button onClick={() => navigate(-1)}>{t("errors.goBack")}</Button>}
                <Button variant={onRetry || canGoBack ? "outline" : "default"} asChild>
                    <Link to="/">{t("oauth.authorize.home")}</Link>
                </Button>
            </div>
        </section>
    );
};

/** Stands in for the card while the application is being looked up, so nothing jumps. */
const Loading = () => (
    <section aria-busy className="panel flex flex-col gap-5 p-6">
        <Skeleton className="h-11 w-32" />
        <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-8 w-4/5" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-11 w-full" />
    </section>
);

const hostOf = (url: string) => {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
};

type Request = { clientId: string; redirectUri: string; state?: string };

/**
 * The consent itself, in the order the questions come up: which application is asking, with
 * which of my accounts, what it gets to see — and then one large button. Declining is not a
 * dead end either: it goes back to the application with the standard `access_denied`.
 */
const Consent = ({ request, client }: { request: Request; client: string }) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const queryClient = useQueryClient();
    const logout = useSessionStore((state) => state.logout);
    const authorize = useOAuthAuthorize();
    const host = hostOf(request.redirectUri);
    const busy = authorize.isPending || authorize.isSuccess;

    // the redirect URI is known to belong to the client by the time this renders
    const deniedUrl = useMemo(() => {
        const url = new URL(request.redirectUri);

        url.searchParams.set("error", "access_denied");

        if (request.state !== undefined) url.searchParams.set("state", request.state);

        return url.toString();
    }, [request.redirectUri, request.state]);

    return (
        <section className="panel relative overflow-hidden">
            <div className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-40 [mask-image:linear-gradient(to_bottom_left,black,transparent_70%)]" />
            <div className={cn("relative flex flex-col gap-5 pt-6 pb-5", pad)}>
                <Handshake client={client} busy={busy} />
                <div className="flex flex-col gap-1.5">
                    <span className="eyebrow">{t("oauth.authorize.title")}</span>
                    <h1 className="text-2xl leading-tight font-semibold tracking-tight break-words sm:text-[1.75rem]">
                        <Trans
                            i18nKey="oauth.authorize.heading"
                            values={{ client }}
                            components={{ b: <span className="text-primary" /> }}
                        />
                    </h1>
                </div>
            </div>
            <div className={cn("bg-muted/40 flex items-center gap-3 border-y py-3", pad)}>
                <UserAvatar name={user.full_name} src={user.picture_url} className="size-10" />
                <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{user.full_name}</span>
                    <span className="text-muted-foreground truncate text-xs">{user.email}</span>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={busy}
                    onClick={() => {
                        // RequireAuth then sends the visitor to the login page and back here
                        logout();
                        queryClient.clear();
                    }}
                >
                    {t("oauth.authorize.switchAccount")}
                </Button>
            </div>
            <div className={cn("flex flex-col gap-2.5 py-4", pad)}>
                <h2 className="eyebrow">{t("oauth.authorize.shares.title")}</h2>
                <ul className="flex flex-col gap-2 text-sm">
                    <Share icon={IdCard}>{t("oauth.authorize.shares.identity")}</Share>
                    <Share icon={Users}>{t("oauth.authorize.shares.memberships")}</Share>
                    <Share icon={ShieldCheck} safe>
                        {t("oauth.authorize.shares.readOnly")}
                    </Share>
                </ul>
            </div>
            <div className={cn("flex flex-col gap-3 border-t py-4", pad)}>
                {authorize.isError && (
                    <Notice tone="bad" hint={authorize.error.message}>
                        {t("oauth.authorize.failed")}
                    </Notice>
                )}
                <div className="flex flex-col gap-2 sm:flex-row-reverse">
                    <Button
                        autoFocus
                        className="h-11 min-w-0 flex-1"
                        disabled={busy}
                        onClick={() =>
                            authorize.mutate(
                                {
                                    client_id: request.clientId,
                                    redirect_uri: request.redirectUri,
                                    state: request.state,
                                },
                                { onSuccess: ({ redirect }) => window.location.assign(redirect) }
                            )
                        }
                    >
                        {busy && <LoaderCircle className="animate-spin" />}
                        <span className="truncate">
                            {t("oauth.authorize.continue", {
                                name: user.full_name.split(" ")[0],
                            })}
                        </span>
                        {!busy && <ArrowRight />}
                    </Button>
                    <Button
                        variant="outline"
                        className="h-11"
                        disabled={busy}
                        onClick={() => window.location.assign(deniedUrl)}
                    >
                        {t("oauth.authorize.cancel")}
                    </Button>
                </div>
                <p role="status" className="text-muted-foreground text-center text-xs">
                    {busy ? (
                        t("oauth.authorize.redirecting", { client })
                    ) : (
                        <Trans
                            i18nKey="oauth.authorize.returnsTo"
                            values={{ host }}
                            components={{ b: <span className="font-mono" /> }}
                        />
                    )}
                </p>
            </div>
            {busy && <div className="scanline h-0.5 w-full" />}
        </section>
    );
};

/**
 * Authorization request from a trusted external application (OAuth 2.0 authorization code flow,
 * see apps/backend/src/routes/oauth). Logged out visitors are sent through the login page by
 * `RequireAuth` and come back here afterwards. Whoever lands here arrived from somewhere else
 * and wants to get back, so the page is one card with one decision; a link Kontestis cannot
 * honour says so and offers the way back instead of an empty form.
 */
export const OAuthAuthorizePage = () => {
    const { t } = useTranslation();
    const [params] = useSearchParams();

    usePageTitle(t("oauth.authorize.title"));

    const clientId = params.get("client_id") ?? "";
    const redirectUri = params.get("redirect_uri") ?? "";
    const state = params.get("state") ?? undefined;
    const responseType = params.get("response_type") ?? "code";

    const valid = clientId.length > 0 && redirectUri.length > 0 && responseType === "code";

    const client = useQuery({ ...oauthQueries.client(clientId, redirectUri), enabled: valid });
    const status = client.error?.status;
    // the server said no (unknown application, foreign redirect URI) as opposed to not answering
    const refused = !valid || status === 400 || status === 403 || status === 404;

    return (
        <Frame>
            {client.isSuccess ? (
                <Consent request={{ clientId, redirectUri, state }} client={client.data.name} />
            ) : refused ? (
                <Problem
                    icon={Unplug}
                    title={t("oauth.authorize.invalidTitle")}
                    description={t("oauth.authorize.invalidDescription")}
                />
            ) : client.isError ? (
                <Problem
                    icon={WifiOff}
                    title={t("oauth.authorize.unavailableTitle")}
                    description={t("oauth.authorize.unavailableDescription")}
                    onRetry={() => client.refetch()}
                />
            ) : (
                <Loading />
            )}
        </Frame>
    );
};
