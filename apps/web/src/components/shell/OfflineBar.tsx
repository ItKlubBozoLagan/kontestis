import { onlineManager } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

/**
 * Contest rooms have bad Wi-Fi. When the connection drops, say so plainly and say what is safe:
 * drafts live in the browser, and everything resumes by itself once the network is back.
 */
export const OfflineBar = () => {
    const { t } = useTranslation();
    const online = useSyncExternalStore(
        (listener) => onlineManager.subscribe(listener),
        () => onlineManager.isOnline()
    );

    if (online) return null;

    return (
        <div
            role="alert"
            className="bg-bad/12 border-bad/40 text-foreground flex shrink-0 items-center justify-center gap-2 border-b px-4 py-1.5 text-sm"
        >
            <WifiOff className="text-bad size-4 shrink-0" />
            <span>
                <span className="font-semibold">{t("shell.offline.title")}</span>{" "}
                <span className="text-muted-foreground">{t("shell.offline.hint")}</span>
            </span>
        </div>
    );
};
