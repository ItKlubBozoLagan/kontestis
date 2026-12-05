import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";

import { authQueries } from "@/api/auth";
import { Button } from "@/components/ui/button";
import { rememberLoginRedirect } from "@/features/auth/loginRedirect";
import { cn } from "@/lib/utils";

/**
 * Starts the AAI@EduHr round trip, either to log in or to link the identity to the current
 * account. A login remembers `?redirect=` first, because the address bar will not survive the
 * trip. The logo is black on transparent, so in the dark theme its lightness is flipped (hue
 * kept) instead of shipping a second asset.
 */
export const AaiEduButton = ({
    purpose,
    className,
}: {
    purpose: "login" | "link";
    className?: string;
}) => {
    const { t } = useTranslation();
    const { data } = useQuery(authQueries.aaiEduUrl(purpose));
    const [params] = useSearchParams();

    return (
        <Button
            variant="outline"
            className={cn("h-11 w-64 gap-2", className)}
            disabled={!data}
            aria-label={purpose === "login" ? t("auth.sso.aai") : undefined}
            onClick={() => {
                if (!data) return;

                if (purpose === "login") rememberLoginRedirect(params.get("redirect"));

                window.location.href = data.url;
            }}
        >
            <img
                src="/aai-edu.svg"
                alt={purpose === "login" ? "" : "AAI@EduHr"}
                className="h-6 dark:hue-rotate-180 dark:invert"
            />
            {purpose === "link" && <span className="font-semibold">{t("auth.aai.link")}</span>}
        </Button>
    );
};
