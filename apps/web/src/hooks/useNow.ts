import { useEffect, useState, useSyncExternalStore } from "react";

// one shared ticking clock for every countdown on the page
let now = Date.now();
const listeners = new Set<() => void>();
let interval: ReturnType<typeof setInterval> | undefined;

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    if (!interval) {
        // the clock stood still while nobody was watching: catch up before the first paint
        now = Date.now();
        queueMicrotask(listener);
        interval = setInterval(() => {
            now = Date.now();
            listeners.forEach((it) => it());
        }, 1000);
    }

    return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
            clearInterval(interval);
            interval = undefined;
        }
    };
};

/** Current time in milliseconds, re-rendering every second while mounted. */
export const useNow = () => useSyncExternalStore(subscribe, () => now);

/** Current time that only updates every `interval` ms — for lists that don't need a ticking clock. */
export const useCoarseNow = (interval = 30_000) => {
    const [coarse, setCoarse] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setCoarse(Date.now()), interval);

        return () => clearInterval(timer);
    }, [interval]);

    return coarse;
};
