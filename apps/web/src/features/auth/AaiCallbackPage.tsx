import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { useAaiEduExchange } from "@/api/auth";
import { Logo } from "@/components/common/Logo";
import { takeLoginRedirect } from "@/features/auth/loginRedirect";
import { useSessionStore } from "@/stores/session";

/**
 * AAI@EduHr redirect target. `state` is "login" for a fresh login and "link" when a logged in
 * user connects their AAI@EduHr identity from the account page. The visitor only sees this for
 * a moment, so it says where they came from, where they are going and that it is working.
 */
export const AaiCallbackPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const exchange = useAaiEduExchange();
    const started = useRef(false);
    const hasSession = useSessionStore((state) => !!state.token);

    const code = params.get("code");
    const purpose = params.get("state");
    const valid = !!code && (purpose === "login" || purpose === "link");

    useEffect(() => {
        if (!valid || started.current) return;

        started.current = true;

        exchange.mutate(code, {
            // a login goes back to the page that asked for it (a deep link, a consent screen)
            onSuccess: () =>
                navigate(purpose === "link" ? "/account" : takeLoginRedirect() ?? "/", {
                    replace: true,
                }),
            onError: () => {
                toast.error(t("auth.aai.failed"));
                navigate(purpose === "link" ? "/account" : "/login", { replace: true });
            },
        });
    }, [valid, code, purpose, exchange, navigate, t]);

    if (!valid) return <Navigate to={hasSession ? "/account" : "/login"} replace />;

    return (
        <div
            role="status"
            className="panel animate-rise mx-auto mt-[12vh] w-full max-w-sm overflow-hidden"
        >
            <div className="flex flex-col items-center gap-5 px-6 py-9 text-center">
                <div className="flex items-center gap-3.5">
                    <img
                        src="/aai-edu.svg"
                        alt="AAI@EduHr"
                        className="h-6 dark:hue-rotate-180 dark:invert"
                    />
                    <ArrowRight className="text-muted-foreground size-4" />
                    <Logo className="size-9" />
                </div>
                <div className="flex flex-col gap-1">
                    <span className="text-base font-medium">
                        {purpose === "link" ? t("auth.aai.linking") : t("auth.aai.loggingIn")}
                    </span>
                    <span className="text-muted-foreground text-sm">{t("auth.aai.wait")}</span>
                </div>
            </div>
            <div className="scanline h-0.5 w-full" />
        </div>
    );
};
