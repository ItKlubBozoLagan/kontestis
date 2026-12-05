import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Password field with a reveal toggle. Contest-day passwords are random strings typed from a
 * paper slip, so being able to check what was typed (in a monospace face that tells 0 from O)
 * matters more here than on most login forms.
 */
export const PasswordInput = ({ className, ...props }: ComponentProps<typeof Input>) => {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative">
            <Input
                {...props}
                type={visible ? "text" : "password"}
                className={cn("pr-11", visible && "font-mono", className)}
            />
            <button
                type="button"
                aria-pressed={visible}
                aria-label={t(visible ? "auth.password.hide" : "auth.password.show")}
                onClick={() => setVisible((value) => !value)}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
        </div>
    );
};
