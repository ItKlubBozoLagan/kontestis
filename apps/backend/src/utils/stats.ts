import { DEFAULT_ELO } from "@kontestis/models";
import { Static } from "@sinclair/typebox";

import { AllowedCountWindows, InfluxAggregateNumberResult } from "../influx/InfluxClient";
import { RangeQueryUnion } from "../routes/stats/schemas";

type Range = Static<typeof RangeQueryUnion>;

export const getWindowFromRange = (range: Range): AllowedCountWindows =>
    range === "24h" ? "1h" : ["7d", "30d"].includes(range) ? "1d" : "1mo";

const rangeItemLengthMap: Record<Range, number> = {
    "24h": 24,
    "7d": 7,
    "30d": 30,
    "1y": 12,
};

/** The start of every window up to now, newest first. */
const windowStarts = (range: Range, length = rangeItemLengthMap[range]) => {
    const now = new Date();
    const [year, month, day, hour] = [
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours(),
    ];

    return Array.from({ length }, (_, index) => {
        switch (range) {
            case "24h":
                return new Date(year, month, day, hour - index);
            case "7d":
            case "30d":
                return new Date(year, month, day - index);
            case "1y":
                return new Date(year, month - index);
        }
    });
};

// very simple, if empty, give array where count = 0
//  influx will usually handle all the sorting and making the array nice
//  unless there is no data at all, it then returns nothing
export const fillIfEmpty = <K extends string>(
    source: InfluxAggregateNumberResult<K>,
    key: K,
    range: Range,
    alternateSize?: number
): InfluxAggregateNumberResult<K> => {
    if (source.length > 0) return source.slice(0, alternateSize ?? rangeItemLengthMap[range]);

    return windowStarts(range, alternateSize).map((time) => ({
        time,
        [key]: 0,
    })) as InfluxAggregateNumberResult<K>;
};

const rangeStart = (range: Range, now: Date) => {
    const start = new Date(now);

    if (range === "24h") start.setHours(start.getHours() - 24);
    else if (range === "1y") start.setFullYear(start.getFullYear() - 1);
    else start.setDate(start.getDate() - rangeItemLengthMap[range]);

    return start;
};

/**
 * The rating at the start of the range, at the start of every window in it, after every contest and
 * right now, newest first. Empty for somebody who is unrated; before the first contest it is the
 * rating everybody starts with.
 */
export const eloOverTime = (history: { time: Date; elo: number }[], range: Range) => {
    if (history.length === 0) return [];

    const now = new Date();
    const start = rangeStart(range, now);
    const times = [now, start, ...windowStarts(range), ...history.map((entry) => entry.time)]
        .filter((time) => time >= start && time <= now)
        .map((time) => time.getTime());

    return [...new Set(times)]
        .sort((a, b) => b - a)
        .map((time) => ({
            time: new Date(time),
            last:
                history.filter((entry) => entry.time.getTime() <= time).at(-1)?.elo ?? DEFAULT_ELO,
        }));
};
