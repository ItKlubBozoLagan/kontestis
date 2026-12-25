/* eslint-env jest */

import { eloOverTime } from "./stats";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

describe("eloOverTime", () => {
    it("has nothing for somebody who is unrated", () => {
        expect(eloOverTime([], "1y")).toEqual([]);
    });

    it("gives the rating at each time, newest first", () => {
        const history = [
            { time: daysAgo(400), elo: 1300 },
            { time: daysAgo(3.5), elo: 1450 },
        ];
        const week = eloOverTime(history, "7d");

        expect(week.map((it) => it.last).slice(0, 3)).toEqual([1450, 1450, 1450]);
        expect(week.at(-1)?.last).toBe(1300);
        expect(week).toContainEqual({ time: history[1].time, last: 1450 });
        expect(week.every((it, index) => index === 0 || it.time < week[index - 1].time)).toBe(true);
    });

    it("covers the whole range, with every rating in it", () => {
        const history = [
            { time: daysAgo(360), elo: 1400 },
            { time: daysAgo(80.2), elo: 1500 },
            { time: daysAgo(80), elo: 1350 },
        ];
        const year = eloOverTime(history, "1y").map((it) => it.last);

        expect(year.at(-1)).toBe(1200);
        expect(Math.max(...year)).toBe(1500);
        expect(year[0]).toBe(1350);
        expect(eloOverTime([{ time: daysAgo(6.9), elo: 1400 }], "7d").at(-1)?.last).toBe(1200);
    });

    it("starts at 1200 before the first contest", () => {
        const year = eloOverTime([{ time: daysAgo(1), elo: 1330 }], "1y");

        expect(year[0].last).toBe(1330);
        expect(year.at(-1)?.last).toBe(1200);
    });
});
