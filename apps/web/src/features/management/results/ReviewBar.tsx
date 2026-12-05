import { ArrowLeft, ChevronLeft, ChevronRight, ListOrdered, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
    type ReviewItem,
    type ReviewOrder,
    useReviewOrder,
} from "@/features/management/results/model";
import { cn } from "@/lib/utils";

/** Where the open review sits in the grading pass; `undefined` while the pass is loading. */
export type PassProgress = {
    /** 1-based place in the pass, 0 when the submission is not part of it. */
    place: number;
    total: number;
    reviewed: number;
    previous?: ReviewItem;
    next?: ReviewItem;
};

const Step = ({
    item,
    label,
    hotkey,
    children,
}: {
    item: ReviewItem | undefined;
    label: string;
    hotkey: string;
    children: ReactNode;
}) => {
    const button = (
        <Button variant="outline" size="icon" className="size-8" disabled={!item} asChild={!!item}>
            {item ? (
                <Link to={`/review/${item.final.id}`} aria-label={label}>
                    {children}
                </Link>
            ) : (
                children
            )}
        </Button>
    );

    if (!item) return button;

    return (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
                <span className="max-w-56 truncate">
                    {label}: {item.member.full_name}
                </span>
                <kbd className="kbd">{hotkey}</kbd>
            </TooltipContent>
        </Tooltip>
    );
};

const orders = [
    { value: "participant", icon: Users },
    { value: "task", icon: ListOrdered },
] as const;

/**
 * The strip that stays on screen through a whole grading pass: the way back, how far along the
 * grader is and how many submissions are left, the walking order and the steps to either side.
 */
export const ReviewBar = ({
    resultsHref,
    contestName,
    progress,
}: {
    resultsHref: string;
    contestName: string;
    progress: PassProgress | undefined;
}) => {
    const { t } = useTranslation();
    const order = useReviewOrder((state) => state.order);
    const setOrder = useReviewOrder((state) => state.setOrder);
    const left = progress ? progress.total - progress.reviewed : 0;

    return (
        <div className="before:bg-background sticky top-2 z-20 -mt-2 before:absolute before:inset-x-0 before:-top-10 before:h-10">
            <div className="panel bg-card/95 relative flex items-center gap-2 px-2 py-1.5 backdrop-blur sm:gap-3 sm:px-3">
                <Button variant="ghost" size="sm" className="-ml-1 shrink-0 px-2" asChild>
                    <Link to={resultsHref}>
                        <ArrowLeft />
                        <span className="hidden max-w-48 truncate md:inline">{contestName}</span>
                        <span className="md:hidden">{t("management.review.back")}</span>
                    </Link>
                </Button>

                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    {progress ? (
                        <>
                            <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                                {progress.place > 0 ? progress.place : "–"}
                                <span className="text-muted-foreground font-normal">
                                    {" / "}
                                    {progress.total}
                                </span>
                            </span>
                            <div
                                role="progressbar"
                                aria-label={t("management.review.progress")}
                                aria-valuemin={0}
                                aria-valuemax={progress.total}
                                aria-valuenow={progress.reviewed}
                                className="bg-muted hidden h-1.5 min-w-12 flex-1 overflow-hidden rounded-full sm:block sm:max-w-56"
                            >
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-[width] duration-500",
                                        left === 0 ? "bg-ok" : "bg-partial"
                                    )}
                                    style={{
                                        width: `${
                                            progress.total > 0
                                                ? (progress.reviewed / progress.total) * 100
                                                : 0
                                        }%`,
                                    }}
                                />
                            </div>
                            <span
                                className={cn(
                                    "flex h-6 shrink-0 items-center rounded-full border px-2.5 text-xs font-medium whitespace-nowrap",
                                    left === 0
                                        ? "border-ok/40 bg-ok/12 text-ok"
                                        : "border-partial/40 bg-partial/12 text-partial"
                                )}
                            >
                                {left === 0
                                    ? t("management.review.allDone")
                                    : t("management.review.left", { count: left })}
                            </span>
                        </>
                    ) : (
                        <Skeleton className="h-5 w-40" />
                    )}
                </div>

                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={order}
                    onValueChange={(value) => value && setOrder(value as ReviewOrder)}
                    aria-label={t("management.review.order.label")}
                    className="shrink-0"
                >
                    {orders.map(({ value, icon: Icon }) => (
                        <ToggleGroupItem
                            key={value}
                            value={value}
                            className="gap-1.5 px-2.5"
                            aria-label={t(`management.review.order.${value}`)}
                            title={t(`management.review.order.${value}Hint`)}
                        >
                            <Icon className="size-3.5" />
                            <span className="hidden lg:inline">
                                {t(`management.review.order.${value}`)}
                            </span>
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>

                <div className="flex shrink-0 items-center gap-1">
                    <Step item={progress?.previous} label={t("common.previous")} hotkey="K">
                        <ChevronLeft />
                    </Step>
                    <Step item={progress?.next} label={t("common.next")} hotkey="J">
                        <ChevronRight />
                    </Step>
                </div>
            </div>
        </div>
    );
};
