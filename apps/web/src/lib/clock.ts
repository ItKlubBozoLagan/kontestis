import type { Contest } from "@kontestis/models";
import { useEffect, useState } from "react";

import { useNow } from "@/hooks/useNow";
import { contestEnd, type ContestPhase, contestPhase } from "@/lib/contest";

export type Timed = Pick<Contest, "start_time" | "duration_seconds">;

const pad = (value: number) => value.toString().padStart(2, "0");

/** "2:31:05" style clock; days are split off so a week-long contest stays readable. */
export const formatClock = (millis: number) => {
    const total = Math.max(0, Math.floor(millis / 1000));
    const days = Math.floor(total / 86_400);
    const hours = Math.floor((total % 86_400) / 3600);
    const clock = `${hours}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;

    return days > 0 ? `${days}d ${clock}` : clock;
};

/** How much attention the remaining time deserves. */
export type Urgency = "calm" | "soon" | "critical";

const FIVE_MINUTES = 5 * 60_000;
const FIFTEEN_MINUTES = 15 * 60_000;

export type ContestClockState = {
    phase: ContestPhase;
    /** Milliseconds until the next phase change (start or end); 0 once finished. */
    remaining: number;
    /** 0–1 share of the contest that has elapsed. */
    progress: number;
    urgency: Urgency;
    end: number;
};

export const clockState = (contest: Timed, now: number): ContestClockState => {
    const phase = contestPhase(contest, now);
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);
    const remaining = phase === "running" ? end - now : phase === "upcoming" ? start - now : 0;

    return {
        phase,
        remaining,
        end,
        progress:
            phase === "running" ? (now - start) / (end - start) : phase === "finished" ? 1 : 0,
        urgency:
            phase !== "running"
                ? "calm"
                : remaining <= FIVE_MINUTES
                ? "critical"
                : remaining <= FIFTEEN_MINUTES
                ? "soon"
                : "calm",
    };
};

/** Ticking contest clock (re-renders every second). */
export const useContestClock = (contest: Timed) => clockState(contest, useNow());

export const urgencyText: Record<Urgency, string> = {
    calm: "text-foreground",
    soon: "text-partial",
    critical: "text-bad",
};

export const urgencyBar: Record<Urgency, string> = {
    calm: "bg-primary",
    soon: "bg-partial",
    critical: "bg-bad",
};

/**
 * The phase of a contest without a per-second re-render: it only updates at the moment the
 * contest starts or ends. Use this (not `useNow`) high in the tree.
 */
export const useContestPhase = (contest: Timed): ContestPhase => {
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);
    const [phase, setPhase] = useState(() => contestPhase(contest));

    useEffect(() => {
        const update = () =>
            setPhase(
                contestPhase({
                    start_time: new Date(start),
                    duration_seconds: (end - start) / 1000,
                })
            );

        update();

        const now = Date.now();
        const next = now < start ? start - now : now <= end ? end - now : null;

        if (next === null) return;

        // setTimeout overflows past ~24.8 days
        const timeout = setTimeout(update, Math.min(next + 250, 2 ** 31 - 1));

        return () => clearTimeout(timeout);
    }, [start, end, phase]);

    return phase;
};
