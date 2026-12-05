import {
    type DefaultError,
    keepPreviousData,
    type QueryKey,
    useQuery,
    type UseQueryOptions,
} from "@tanstack/react-query";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
    Area,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ComposedChart,
    Line,
    XAxis,
    YAxis,
} from "recharts";

import type { CountStatisticWithPeriod, StatisticRange } from "@/api/stats";
import {
    type ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { UsageSample } from "@/features/admin/metrics";
import { formatCount } from "@/features/admin/parts";
import { cn } from "@/lib/utils";

export const RANGES: StatisticRange[] = ["24h", "7d", "30d", "1y"];

// what the API reports when the previous period was empty: growth from nothing has no percentage
const NO_BASELINE = 9.99;
const REFRESH_MS = 5000;

type Formats = { tick: Intl.DateTimeFormatOptions; label: Intl.DateTimeFormatOptions };

// one bucket is an hour, a day or a month, so each range names its buckets differently
const FORMATS: Record<StatisticRange, Formats> = {
    "24h": {
        tick: { hour: "2-digit", minute: "2-digit" },
        label: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
    },
    "7d": {
        tick: { weekday: "short", day: "numeric" },
        label: { weekday: "long", day: "numeric", month: "long" },
    },
    "30d": {
        tick: { day: "numeric", month: "numeric" },
        label: { weekday: "long", day: "numeric", month: "long" },
    },
    "1y": { tick: { month: "short" }, label: { month: "long", year: "numeric" } },
};

/** Bucket labels in Croatian time, like every other date in Kontestis, in the UI language. */
const useBucketFormat = (range: StatisticRange) => {
    const { i18n } = useTranslation();
    const locale = i18n.resolvedLanguage === "hr" ? "hr-HR" : "en-GB";

    return useMemo(() => {
        const make = (options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zagreb", ...options });
        const tick = make(FORMATS[range].tick);
        const label = make(FORMATS[range].label);

        return {
            tick: (time: number) => tick.format(time),
            label: (time: number) => label.format(time),
        };
    }, [locale, range]);
};

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export const RangeToggle = ({
    value,
    onChange,
}: {
    value: StatisticRange;
    onChange: (range: StatisticRange) => void;
}) => {
    const { t } = useTranslation();

    return (
        <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={value}
            aria-label={t("admin.trends.range")}
            onValueChange={(next) => next && onChange(next as StatisticRange)}
        >
            {RANGES.map((range) => (
                <ToggleGroupItem key={range} value={range} className="px-2.5 font-mono text-xs">
                    {t(`admin.ranges.${range}`)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
};

const signed = (change: number) => {
    const percent = Math.abs(change * 100);

    return `${change > 0 ? "+" : "−"}${percent.toFixed(percent >= 100 ? 0 : 1)}%`;
};

/**
 * A total judged against the period before it. Direction is carried by the icon and the sign,
 * colour only repeats it; "up from nothing" is said in words instead of as an absurd percentage.
 */
export const Delta = ({ change, range }: { change: number; range: StatisticRange }) => {
    const { t } = useTranslation();
    const period = t(`admin.trends.periods.${range}`);

    if (change === NO_BASELINE)
        return (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <TrendingUp className="text-ok size-3.5 shrink-0" />
                {t("admin.trends.fromZero", { period })}
            </span>
        );

    const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;

    return (
        <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <span
                className={cn(
                    "flex items-center gap-1 font-mono font-semibold tabular-nums",
                    change > 0 && "text-ok",
                    change < 0 && "text-bad"
                )}
            >
                <Icon className="size-3.5 shrink-0" />
                {change === 0 ? "0%" : signed(change)}
            </span>
            {t("admin.trends.versus", { period })}
        </span>
    );
};

/**
 * How much of something happened per hour, day or month, with the total for the range and how
 * that compares to the range before. Bars rather than a line: each value is a count for one
 * bucket, and the newest bucket — still filling up — is drawn fainter so it is not misread as
 * a drop.
 */
export const TrendPanel = <K extends QueryKey>({
    title,
    unit,
    range,
    query,
    color,
    actions,
}: {
    title: ReactNode;
    /** What is being counted, for the tooltip ("Requests"). */
    unit: string;
    range: StatisticRange;
    query: UseQueryOptions<CountStatisticWithPeriod, DefaultError, CountStatisticWithPeriod, K>;
    /** A `--chart-N` token. */
    color: string;
    actions?: ReactNode;
}) => {
    const { t } = useTranslation();
    const format = useBucketFormat(range);
    const { data, isError } = useQuery({
        ...query,
        refetchInterval: REFRESH_MS,
        placeholderData: keepPreviousData,
    });

    const points = useMemo(
        () =>
            (data?.stats ?? [])
                .map((it) => ({ time: it.time.getTime(), count: it.count }))
                .sort((a, b) => a.time - b.time),
        [data]
    );
    const total = points.reduce((sum, point) => sum + point.count, 0);
    const newest = points.at(-1)?.time;
    const config = { count: { label: unit, color } } satisfies ChartConfig;

    return (
        <section className="panel flex min-w-0 flex-col gap-3 p-4">
            <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="flex min-w-0 flex-col gap-2">
                    <h3 className="eyebrow">{title}</h3>
                    {data ? (
                        <>
                            <span className="font-mono text-3xl leading-none font-semibold tabular-nums">
                                {formatCount(total)}
                            </span>
                            <Delta change={data.previousPeriodChange} range={range} />
                        </>
                    ) : (
                        <Skeleton className="h-[52px] w-40" />
                    )}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
            </header>
            {!data ? (
                isError ? (
                    <p className="text-muted-foreground flex h-44 items-center justify-center text-sm">
                        {t("admin.trends.unavailable")}
                    </p>
                ) : (
                    <Skeleton className="h-44 w-full" />
                )
            ) : (
                <ChartContainer config={config} className="aspect-auto h-44 w-full">
                    <BarChart data={points} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis
                            dataKey="time"
                            tickFormatter={format.tick}
                            tickLine={false}
                            axisLine={false}
                            tickMargin={6}
                            minTickGap={16}
                        />
                        <YAxis
                            allowDecimals={false}
                            tickLine={false}
                            axisLine={false}
                            width={36}
                            tickCount={4}
                            tickFormatter={(value: number) => compact.format(value)}
                        />
                        <ChartTooltip
                            cursor={{ fill: "var(--muted)" }}
                            content={
                                <ChartTooltipContent
                                    labelFormatter={(_, payload) => {
                                        const time = payload?.[0]?.payload.time as
                                            | number
                                            | undefined;

                                        if (time === undefined) return "";

                                        return time === newest
                                            ? t("admin.trends.soFar", { when: format.label(time) })
                                            : format.label(time);
                                    }}
                                />
                            }
                        />
                        <Bar
                            dataKey="count"
                            fill="var(--color-count)"
                            radius={[4, 4, 0, 0]}
                            maxBarSize={24}
                            isAnimationActive={false}
                        >
                            {points.map((point) => (
                                <Cell
                                    key={point.time}
                                    fillOpacity={point.time === newest ? 0.45 : 1}
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ChartContainer>
            )}
        </section>
    );
};

export type LiveSeries = { key: keyof UsageSample & string; label: string; color: string };

const clock = new Intl.DateTimeFormat("hr-HR", {
    timeZone: "Europe/Zagreb",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
});

/**
 * The last minute of a usage reading (0–100%), redrawn as samples arrive. The first series
 * gets a faint wash so the eye finds the machine's own line; the scale never moves, so a spike
 * looks like a spike.
 */
export const LiveChart = ({
    samples,
    series,
    className,
}: {
    samples: UsageSample[];
    series: LiveSeries[];
    className?: string;
}) => {
    const config = Object.fromEntries(
        series.map((it) => [it.key, { label: it.label, color: it.color }])
    ) satisfies ChartConfig;
    const [main, ...others] = series;

    return (
        <ChartContainer config={config} className={cn("aspect-auto h-28 w-full", className)}>
            <ComposedChart data={samples} margin={{ left: 0, right: 0, top: 6, bottom: 6 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} hide />
                <YAxis
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                />
                <ChartTooltip
                    content={
                        <ChartTooltipContent
                            labelFormatter={(_, payload) =>
                                payload?.[0] ? clock.format(payload[0].payload.time as number) : ""
                            }
                            formatter={(value, name) => (
                                <span className="flex w-full items-center justify-between gap-3">
                                    <span className="text-muted-foreground flex items-center gap-1.5">
                                        <span
                                            className="size-2 rounded-[2px]"
                                            style={{ background: `var(--color-${name})` }}
                                        />
                                        {config[name as string]?.label}
                                    </span>
                                    <span className="font-mono font-medium tabular-nums">
                                        {Number(value).toFixed(1)}%
                                    </span>
                                </span>
                            )}
                        />
                    }
                />
                <Area
                    dataKey={main.key}
                    type="monotone"
                    stroke={`var(--color-${main.key})`}
                    strokeWidth={2}
                    fill={`var(--color-${main.key})`}
                    fillOpacity={0.1}
                    isAnimationActive={false}
                />
                {others.map((it) => (
                    <Line
                        key={it.key}
                        dataKey={it.key}
                        type="monotone"
                        stroke={`var(--color-${it.key})`}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                    />
                ))}
            </ComposedChart>
        </ChartContainer>
    );
};
