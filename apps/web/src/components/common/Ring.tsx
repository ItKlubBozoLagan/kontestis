import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Circular progress with optional centred content. `color` is any CSS colour. */
export const Ring = ({
    ratio,
    size = 44,
    stroke = 4,
    color = "var(--primary)",
    children,
    className,
}: {
    ratio: number;
    size?: number;
    stroke?: number;
    color?: string;
    children?: ReactNode;
    className?: string;
}) => {
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.max(0, Math.min(1, ratio));

    return (
        <span
            className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
            style={{ width: size, height: size }}
        >
            <svg width={size} height={size} className="-rotate-90" aria-hidden>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth={stroke}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - clamped)}
                    className="transition-[stroke-dashoffset] duration-700 ease-out"
                />
            </svg>
            {children !== undefined && (
                <span className="absolute inset-0 flex items-center justify-center">
                    {children}
                </span>
            )}
        </span>
    );
};
