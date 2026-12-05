/** Whether the viewer asked the system for less motion. */
export const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scroll behaviour for programmatic scrolling: instant when motion should be reduced. */
export const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");
