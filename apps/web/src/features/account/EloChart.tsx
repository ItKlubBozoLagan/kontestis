import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ReferenceDot,
    ReferenceLine,
    XAxis,
    YAxis,
} from "recharts";

import { type StatisticRange, statsQueries } from "@/api/stats";
import {
    type ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatDateTime, formatMonthShort, formatTime } from "@/lib/format";
import { RANKS } from "@/lib/rank";
import { cn } from "@/lib/utils";

const RANGES: StatisticRange[] = ["24h", "7d", "30d", "1y"];

const dayMonth = new Intl.DateTimeFormat("hr-HR", {
    timeZone: "Europe/Zagreb",
    day: "numeric",
    month: "numeric",
});

const formatTick = (time: number, range: StatisticRange, language: string) => {
    const date = new Date(time);

    if (range === "24h") return formatTime(date);

    if (range === "1y") return formatMonthShort(date, language);

    return dayMonth.format(date);
};

type Point = { time: number; elo: number };

/** Padded so a flat history is a line through the middle rather than one glued to an edge. */
const yDomain = (points: Point[]): [number, number] => {
    const values = points.map((point) => point.elo);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = max === min ? 100 : Math.max(20, Math.round((max - min) * 0.15));

    return [Math.max(0, Math.floor((min - pad) / 10) * 10), Math.ceil((max + pad) / 10) * 10];
};

/**
 * The change over the period — the chart's headline, since the rating itself already leads the
 * page: up is good, down is not, flat is just flat.
 */
const Delta = ({ change, range }: { change: number; range: StatisticRange }) => {
    const { t } = useTranslation();
    const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;

    return (
        <div className="flex flex-col gap-1.5">
            <span
                className={cn(
                    "flex items-center gap-1 leading-none font-semibold",
                    change > 0 && "text-ok",
                    change < 0 && "text-bad"
                )}
            >
                <Icon className="size-6 shrink-0" />
                {change === 0 ? (
                    <span className="text-2xl tracking-tight">{t("account.history.steady")}</span>
                ) : (
                    <span className="font-mono text-3xl tabular-nums">
                        {change > 0 ? "+" : "−"}
                        {Math.abs(change)}
                    </span>
                )}
            </span>
            <span className="text-muted-foreground text-xs">
                {t(`account.history.span.${range}`)}
            </span>
        </div>
    );
};

const Extreme = ({ label, value }: { label: string; value: number }) => (
    <div className="flex flex-col gap-0.5">
        <span className="eyebrow">{label}</span>
        <span className="font-mono text-base leading-tight font-semibold tabular-nums">
            {value}
        </span>
    </div>
);

const Plot = ({ points, range }: { points: Point[]; range: StatisticRange }) => {
    const { t, i18n } = useTranslation();
    const config = {
        elo: { label: t("account.history.rating"), color: "var(--primary)" },
    } satisfies ChartConfig;
    const domain = yDomain(points);
    const last = points[points.length - 1];
    // rank thresholds the line passed (or is about to): the moments worth seeing
    const thresholds = RANKS.filter((rank) => rank.min > domain[0] && rank.min < domain[1]);

    return (
        <ChartContainer
            config={config}
            // a fixed height that may grow: alone in a column (phones) nothing stretches the panel
            className="aspect-auto h-56 w-full shrink-0 grow [&_.recharts-cartesian-axis-tick_text]:font-mono"
        >
            <AreaChart data={points} margin={{ left: 0, right: 16, top: 12, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                    dataKey="time"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(value: number) => formatTick(value, range, i18n.language)}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={28}
                />
                <YAxis
                    domain={domain}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    allowDecimals={false}
                />
                {thresholds.map((rank) => (
                    <ReferenceLine
                        key={rank.name}
                        y={rank.min}
                        stroke={rank.color}
                        strokeOpacity={0.7}
                        label={{
                            value: t(`ranks.${rank.name}`),
                            position: "insideBottomRight",
                            fill: "var(--muted-foreground)",
                            fontSize: 10,
                        }}
                    />
                ))}
                <ChartTooltip
                    cursor={{ stroke: "var(--input)" }}
                    content={
                        <ChartTooltipContent
                            indicator="line"
                            labelFormatter={(_, payload) => {
                                const time = payload?.[0]?.payload?.time as number | undefined;

                                return time ? formatDateTime(new Date(time)) : "";
                            }}
                        />
                    }
                />
                <Area
                    dataKey="elo"
                    type="stepAfter"
                    stroke="var(--color-elo)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    fill="var(--color-elo)"
                    fillOpacity={0.1}
                    dot={false}
                    activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                    isAnimationActive={false}
                />
                <ReferenceDot
                    x={last.time}
                    y={last.elo}
                    r={4}
                    fill="var(--color-elo)"
                    stroke="var(--card)"
                    strokeWidth={2}
                />
            </AreaChart>
        </ChartContainer>
    );
};

/**
 * The rating over time. The headline is what people look for first — did it go up or down over
 * the period — with the peak and the low next to it (or the one value it held, when it never
 * moved); the line itself is drawn as steps because a rating only moves when a contest is rated.
 */
export const EloChart = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const [range, setRange] = useState<StatisticRange>("1y");
    const { data, isPending } = useQuery(statsQueries.elo(range));

    const points = useMemo(
        () =>
            [...(data ?? [])]
                .sort((a, b) => a.time.getTime() - b.time.getTime())
                .map((it) => ({ time: it.time.getTime(), elo: it.last })),
        [data]
    );
    const values = points.map((point) => point.elo);
    const hasHistory = points.length > 0;
    const peak = Math.max(...values);
    const low = Math.min(...values);

    return (
        <section className={cn("panel flex min-w-0 flex-col gap-3 p-4", className)}>
            <header className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="eyebrow">{t("account.history.title")}</h2>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={range}
                    aria-label={t("account.history.range")}
                    onValueChange={(value) => value && setRange(value as StatisticRange)}
                >
                    {RANGES.map((it) => (
                        <ToggleGroupItem key={it} value={it} className="px-2.5 font-mono text-xs">
                            {t(`account.history.ranges.${it}`)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </header>
            {isPending && <Skeleton className="min-h-72 w-full flex-1" />}
            {!isPending && !hasHistory && (
                <p className="text-muted-foreground m-auto max-w-xs py-16 text-center text-sm">
                    {t("account.history.empty")}
                </p>
            )}
            {!isPending && hasHistory && (
                <>
                    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                        <Delta change={values[values.length - 1] - values[0]} range={range} />
                        <div className="flex gap-6">
                            {peak === low ? (
                                <Extreme label={t("account.history.rating")} value={peak} />
                            ) : (
                                <>
                                    <Extreme label={t("account.history.peak")} value={peak} />
                                    <Extreme label={t("account.history.low")} value={low} />
                                </>
                            )}
                        </div>
                    </div>
                    <Plot points={points} range={range} />
                </>
            )}
        </section>
    );
};
