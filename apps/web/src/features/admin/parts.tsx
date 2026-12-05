import type { AdminContestListItem } from "@kontestis/models";
import { Search } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import type { UserSearchParams } from "@/api/users";
import { Input } from "@/components/ui/input";
import { i18n } from "@/i18n/i18n";
import { cn } from "@/lib/utils";

export const USERS_PAGE_SIZE = 25;

/** What the users page opens with; the layout reads the same query for its tab count. */
export const FIRST_PAGE: UserSearchParams = {
    search: "",
    page: 0,
    pageSize: USERS_PAGE_SIZE,
    sort: "name",
};

/** A contest's workspace, opened in the organisation that owns it. */
export const manageHref = (contest: AdminContestListItem) =>
    `/management/${contest.id}?org=${contest.organisation_id}`;

/** "1,301" / "1.301": counts grouped the way the UI language writes them. */
export const formatCount = (value: number) =>
    value.toLocaleString(i18n.resolvedLanguage === "hr" ? "hr-HR" : "en-GB");

export type Figure = {
    label: ReactNode;
    value: ReactNode;
    /** Signal colour class for a figure that is a state, not just a size (`text-ok`). */
    tone?: string;
    /** Shows the pulsing dot of something happening right now. */
    live?: boolean;
};

/**
 * The numbers a section opens with, in place of a title: the tab already says where you are,
 * so the first line of the page says how much there is.
 */
export const Figures = ({ items, className }: { items: Figure[]; className?: string }) => (
    <dl className={cn("flex flex-wrap gap-x-8 gap-y-3", className)}>
        {items.map((item, index) => (
            <div key={index} className="flex flex-col gap-1">
                <dt className="eyebrow flex items-center gap-1.5">
                    {item.live && <span className="bg-ok animate-breathe size-1.5 rounded-full" />}
                    {item.label}
                </dt>
                <dd
                    className={cn(
                        "font-mono text-3xl leading-none font-semibold tabular-nums",
                        item.tone
                    )}
                >
                    {item.value}
                </dd>
            </div>
        ))}
    </dl>
);

export const SearchField = ({
    value,
    onChange,
    placeholder,
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    className?: string;
}) => (
    <div className={cn("relative w-full sm:w-80", className)}>
        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <Input
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="bg-card h-8 pl-8"
        />
    </div>
);

/** A number or date in a table cell (the header above it keeps the UI face). */
export const Mono = ({ children, className }: { children: ReactNode; className?: string }) => (
    <span className={cn("font-mono tabular-nums", className)}>{children}</span>
);

/** A thin bar for "how big is this compared to the biggest one" along a table row. */
export const ShareBar = ({ ratio, className }: { ratio: number; className?: string }) => (
    <span className={cn("bg-muted block h-[3px] overflow-hidden rounded-full", className)}>
        <span
            className="bg-foreground/35 block h-full rounded-full"
            style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }}
        />
    </span>
);

/** One consequence of a broadcast, spelled out next to the button that causes it. */
export const Consequence = ({
    icon: Icon,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    children: ReactNode;
}) => (
    <li className="flex items-start gap-2.5">
        <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
        <span className="min-w-0">{children}</span>
    </li>
);
