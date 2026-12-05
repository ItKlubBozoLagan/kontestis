import { useQuery } from "@tanstack/react-query";
import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { type CountStatistic, statsQueries } from "@/api/stats";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatDate, formatMonthShort } from "@/lib/format";
import { cn } from "@/lib/utils";

/** An empty day, then four steps of the "ok" signal colour. */
const LEVELS = ["bg-foreground/[0.07]", "bg-ok/25", "bg-ok/45", "bg-ok/70", "bg-ok"];

const WEEKDAYS = 7;

const levelFor = (value: number, max: number) =>
    value <= 0 ? 0 : Math.min(4, Math.ceil((value / max) * 4));

type Week = { start: Date; days: (CountStatistic | null)[] };

/** Monday-first weeks. Days are placed by weekday, so a gap in the data cannot shift a row. */
const toWeeks = (days: CountStatistic[]) => {
    const weeks: Week[] = [];

    for (const day of days) {
        const weekday = (day.time.getDay() + 6) % WEEKDAYS;
        const start = new Date(
            day.time.getFullYear(),
            day.time.getMonth(),
            day.time.getDate() - weekday
        );

        if (weeks.at(-1)?.start.getTime() !== start.getTime())
            weeks.push({ start, days: Array.from({ length: WEEKDAYS }, () => null) });

        weeks.at(-1)!.days[weekday] = day;
    }

    return weeks;
};

/** The longest run of active days, and the run that is still alive (today may yet be empty). */
const streaks = (days: CountStatistic[]) => {
    let longest = 0;
    let run = 0;

    for (const day of days) {
        run = day.count > 0 ? run + 1 : 0;
        longest = Math.max(longest, run);
    }

    const last = days.length - 1;
    let current = 0;

    for (let index = last; index >= 0; index--) {
        if (days[index].count > 0) current++;
        else if (index < last) break;
    }

    return { longest, current };
};

/**
 * Older weeks drop off as the panel narrows (a year, then about nine, seven and six months), so
 * the cells stay a readable size and the calendar never needs to scroll sideways.
 */
const weekVisibility = (fromEnd: number) => {
    if (fromEnd < 26) return "contents";

    if (fromEnd < 32) return "hidden @lg:contents";

    if (fromEnd < 40) return "hidden @2xl:contents";

    return "hidden @4xl:contents";
};

const CalendarGrid = ({
    weeks,
    max,
    onHover,
}: {
    weeks: Week[];
    max: number;
    onHover: (day: CountStatistic | null) => void;
}) => {
    const { t, i18n } = useTranslation();
    // 2024-01-01 was a Monday; only the weekday names are taken from these dates
    const weekdays = Array.from({ length: WEEKDAYS }, (_, index) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: "short" }).format(
            new Date(2024, 0, 1 + index)
        )
    );

    return (
        <div
            className="grid grid-flow-col grid-cols-[auto] grid-rows-[auto_repeat(7,auto)] gap-0.5 [grid-auto-columns:minmax(0,1fr)] @lg:gap-[3px]"
            onMouseLeave={() => onHover(null)}
        >
            <span />
            {weekdays.map((weekday, index) => (
                <span
                    key={weekday}
                    className="text-muted-foreground self-center pr-1.5 text-[10px] leading-none"
                >
                    {index % 2 === 0 ? weekday : ""}
                </span>
            ))}
            {weeks.map((week, index) => {
                const sunday = new Date(week.start);

                sunday.setDate(sunday.getDate() + WEEKDAYS - 1);

                return (
                    <div
                        key={week.start.getTime()}
                        className={weekVisibility(weeks.length - 1 - index)}
                    >
                        <span className="text-muted-foreground h-4 overflow-visible text-[10px] leading-none whitespace-nowrap">
                            {/* the week a month begins in carries that month's name */}
                            {sunday.getDate() <= WEEKDAYS
                                ? formatMonthShort(sunday, i18n.language)
                                : ""}
                        </span>
                        {week.days.map((day, weekday) =>
                            day ? (
                                <span
                                    key={weekday}
                                    title={t("activity.day", {
                                        count: day.count,
                                        date: formatDate(day.time),
                                    })}
                                    onMouseEnter={() => onHover(day)}
                                    className={cn(
                                        "aspect-square w-full rounded-[3px]",
                                        LEVELS[levelFor(day.count, max)]
                                    )}
                                />
                            ) : (
                                <span key={weekday} />
                            )
                        )}
                    </div>
                );
            })}
        </div>
    );
};

/** Memoised: hovering a day updates the footer, which must not redraw 365 cells. */
const Calendar = memo(CalendarGrid);

const Figure = ({ label, value, live }: { label: string; value: number; live?: boolean }) => (
    <div className="flex flex-col gap-0.5">
        <span className="eyebrow">{label}</span>
        <span
            className={cn(
                "font-mono text-xl leading-tight font-semibold tabular-nums",
                live && "text-ok"
            )}
        >
            {value}
        </span>
    </div>
);

/**
 * The viewer's year of submissions as a calendar: one cell per day, greener the busier it was,
 * with the habits that make it readable at a glance — how many days they showed up and whether
 * they are on a streak.
 */
export const SubmissionActivity = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const [acceptedOnly, setAcceptedOnly] = useState(false);
    const [hovered, setHovered] = useState<CountStatistic | null>(null);
    const { data, isPending } = useQuery(statsQueries.submissions(acceptedOnly));

    const { weeks, total, max, activeDays, longest, current } = useMemo(() => {
        const days = [...(data ?? [])].sort((a, b) => a.time.getTime() - b.time.getTime());

        return {
            weeks: toWeeks(days),
            total: days.reduce((sum, day) => sum + day.count, 0),
            max: Math.max(1, ...days.map((day) => day.count)),
            activeDays: days.filter((day) => day.count > 0).length,
            ...streaks(days),
        };
    }, [data]);

    return (
        <section className={cn("panel @container flex w-full flex-col gap-4 p-4", className)}>
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 className="eyebrow">{t("activity.title")}</h2>
                <label className="text-muted-foreground flex items-center gap-2 text-xs">
                    <Switch size="sm" checked={acceptedOnly} onCheckedChange={setAcceptedOnly} />
                    {t("activity.acceptedOnly")}
                </label>
            </header>
            <div className="flex flex-wrap gap-x-5 gap-y-3 @lg:gap-x-8">
                <Figure label={t("account.activity.activeDays")} value={activeDays} />
                <Figure label={t("account.activity.streak")} value={current} live={current > 0} />
                <Figure label={t("account.activity.longest")} value={longest} />
            </div>
            {isPending ? (
                <Skeleton className="h-28 w-full" />
            ) : (
                <Calendar weeks={weeks} max={max} onHover={setHovered} />
            )}
            <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
                <span className="tabular-nums">
                    {hovered
                        ? t("activity.day", {
                              count: hovered.count,
                              date: formatDate(hovered.time),
                          })
                        : t("activity.total", { count: total })}
                </span>
                <span className="flex items-center gap-1">
                    {t("activity.less")}
                    {LEVELS.map((level) => (
                        <span key={level} className={cn("size-2.5 rounded-[3px]", level)} />
                    ))}
                    {t("activity.more")}
                </span>
            </footer>
        </section>
    );
};
