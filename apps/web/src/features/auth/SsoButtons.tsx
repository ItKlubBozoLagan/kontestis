import { GoogleLogin } from "@react-oauth/google";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useGoogleLogin } from "@/api/auth";
import { useTheme } from "@/components/theme/ThemeProvider";
import { AaiEduButton } from "@/features/auth/AaiEduButton";

// Google only renders its button between these widths
const GOOGLE_MIN_WIDTH = 200;
const GOOGLE_MAX_WIDTH = 400;

/** Width of an element, tracked so Google's fixed-size button can fill its column. */
const useMeasuredWidth = () => {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState<number>();

    useLayoutEffect(() => {
        const element = ref.current;

        if (!element) return;

        const observer = new ResizeObserver(([entry]) =>
            setWidth(Math.round(entry.contentRect.width))
        );

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return [ref, width] as const;
};

/**
 * The password-less ways in, as two equal buttons: Google (only when a client id is configured)
 * and AAI@EduHr. Both create the account on first use, which is why the register page offers
 * them too.
 */
export const SsoButtons = ({ onError }: { onError: (message: string) => void }) => {
    const { t } = useTranslation();
    const { resolvedTheme } = useTheme();
    const googleLogin = useGoogleLogin();
    const [frame, width] = useMeasuredWidth();
    const failed = () => onError(t("auth.login.errors.google"));

    return (
        <div ref={frame} className="flex w-full flex-col gap-2.5">
            {import.meta.env.VITE_OAUTH_CLIENT_ID && width !== undefined && (
                // Google's iframe is transparent; under a dark colour scheme the browser would
                // paint a white box behind it
                <div className="flex h-10 items-center justify-center [color-scheme:light]">
                    <GoogleLogin
                        onSuccess={({ credential }) =>
                            credential && googleLogin.mutate(credential, { onError: failed })
                        }
                        onError={failed}
                        width={Math.min(
                            GOOGLE_MAX_WIDTH,
                            Math.max(GOOGLE_MIN_WIDTH, width)
                        ).toString()}
                        size="large"
                        text="continue_with"
                        theme={resolvedTheme === "dark" ? "filled_black" : "outline"}
                        shape="rectangular"
                    />
                </div>
            )}
            <AaiEduButton purpose="login" className="h-10 w-full" />
        </div>
    );
};
