import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/** Tailwind's `lg` breakpoint: from here on two panes fit next to each other. */
export const WIDE = "(min-width: 1024px)";

/** The `short:` variant of index.css: landscape phones and heavily zoomed desktops. */
export const SHORT = "(max-height: 520px)";

/** Whether a media query matches, re-rendering when that changes. */
export const useMediaQuery = (query: string) =>
    useSyncExternalStore(
        (listener) => {
            const media = window.matchMedia(query);

            media.addEventListener("change", listener);

            return () => media.removeEventListener("change", listener);
        },
        () => window.matchMedia(query).matches
    );

const scrollParent = (element: HTMLElement) => {
    for (let node = element.parentElement; node; node = node.parentElement)
        if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;

    return document.documentElement;
};

/** Space reserved under the element by the frames around it (their bottom padding). */
const paddingBelow = (element: HTMLElement, scroller: HTMLElement) => {
    let padding = 0;

    for (let node = element.parentElement; node; node = node.parentElement) {
        padding += Number.parseFloat(getComputedStyle(node).paddingBottom) || 0;

        if (node === scroller) break;
    }

    return padding;
};

/**
 * Height that makes an element end exactly at the bottom of the page's scroll area, whatever
 * sits above it. A work surface with independently scrolling panes (the question inbox) needs a
 * definite height, but it lives inside a document-style layout whose header it doesn't own.
 * Returns `undefined` when disabled, so the element falls back to its natural height.
 */
export const useFillHeight = <T extends HTMLElement>(enabled: boolean, minimum = 440) => {
    const ref = useRef<T>(null);
    const [height, setHeight] = useState<number>();
    // on very low viewports the shell lets the whole document scroll: there is no pane to fill
    const short = useMediaQuery(SHORT);

    useLayoutEffect(() => {
        const element = ref.current;

        if (!enabled || short || !element) return setHeight(undefined);

        const scroller = scrollParent(element);

        const measure = () => {
            const top =
                element.getBoundingClientRect().top -
                scroller.getBoundingClientRect().top +
                scroller.scrollTop;
            const room = scroller.clientHeight - top - paddingBelow(element, scroller);

            setHeight(Math.max(minimum, Math.floor(room)));
        };

        measure();

        // the header above can wrap or grow, and the window can be resized
        const observer = new ResizeObserver(measure);

        observer.observe(scroller);

        if (element.parentElement) observer.observe(element.parentElement);

        return () => observer.disconnect();
    }, [enabled, short, minimum]);

    return { ref, height };
};
