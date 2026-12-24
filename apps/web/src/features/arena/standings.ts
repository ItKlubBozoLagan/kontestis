import type { ContestMemberWithInfo } from "@kontestis/models";
import { type RefObject, useLayoutEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/motion";

export type StandingRow = ContestMemberWithInfo & { total: number; place: number };

/** Leaderboard rows with totals and places; equal totals share a place. */
export const rankMembers = (members: ContestMemberWithInfo[]): StandingRow[] => {
    const rows = members
        .map((member) => ({
            ...member,
            total: Object.values(member.score ?? {}).reduce((sum, score) => sum + score, 0),
            place: 0,
        }))
        .sort((a, b) => b.total - a.total || a.full_name.localeCompare(b.full_name));

    rows.forEach((row, index) => {
        row.place =
            index > 0 && rows[index - 1].total === row.total ? rows[index - 1].place : index + 1;
    });

    return rows;
};

/**
 * How wide the results table may get. Past this the problem columns only drift apart, so a
 * contest with few problems gets a narrower table instead of a stretched one.
 */
export const standingsMaxWidth = (problems: number) => Math.max(640, 440 + problems * 128);

/**
 * FLIP animation for a reordering list: children carrying `data-flip-key` glide from their old
 * position to the new one when `signature` (the order) changes. Makes an overtake on a live
 * leaderboard visible instead of rows silently swapping.
 */
export const useFlip = <T extends HTMLElement>(signature: string): RefObject<T | null> => {
    const container = useRef<T>(null);
    const positions = useRef(new Map<string, number>());

    useLayoutEffect(() => {
        const root = container.current;

        if (!root) return;

        const calm = prefersReducedMotion();

        const next = new Map<string, number>();

        for (const element of root.querySelectorAll<HTMLElement>("[data-flip-key]")) {
            const key = element.dataset.flipKey!;
            const top = element.offsetTop;
            const previous = positions.current.get(key);

            next.set(key, top);

            if (!calm && previous !== undefined && previous !== top)
                element.animate(
                    [{ transform: `translateY(${previous - top}px)` }, { transform: "none" }],
                    { duration: 600, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
                );
        }

        positions.current = next;
    }, [signature]);

    return container;
};
