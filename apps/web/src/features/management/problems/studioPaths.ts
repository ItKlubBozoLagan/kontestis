/** URLs inside the problem studio (`/management/:contestId/problems/:problemId/...`). */
export const problemPath = (contestId: bigint | string, problemId: bigint | string) =>
    `/management/${contestId}/problems/${problemId}`;

export const PROBLEM_VIEW_PARAM = "view";

/**
 * The editors of the problem itself. They share one URL and switch with `?view=`, so moving
 * between the statement, the limits and the solution never leaves the problem's draft.
 */
export const PROBLEM_VIEWS = ["statement", "setup", "solution", "tests", "submissions"] as const;

export type ProblemView = (typeof PROBLEM_VIEWS)[number];

export const viewPath = (base: string, view: ProblemView) =>
    view === "statement" ? base : `${base}?${PROBLEM_VIEW_PARAM}=${view}`;

export type StudioLocation =
    | { kind: "root"; view: ProblemView }
    | { kind: "generators" }
    | { kind: "generator"; generatorId: string }
    | { kind: "cluster"; clusterId: string }
    | { kind: "testcase"; clusterId: string; testcaseId: string };

/** `?view=` of the problem root; the old `?tab=submissions` links still open the submissions. */
export const studioView = (params: URLSearchParams): ProblemView => {
    const raw = params.get(PROBLEM_VIEW_PARAM) ?? params.get("tab");

    return PROBLEM_VIEWS.find((view) => view === raw) ?? "statement";
};

/** Whether a pathname is the problem root or one of the pages below it. */
export const isInside = (pathname: string, base: string) =>
    pathname === base || pathname.startsWith(`${base}/`);

/** Which studio entry a pathname (+ `?view=`) points at, relative to the problem root. */
export const parseStudioLocation = (
    pathname: string,
    base: string,
    params: URLSearchParams
): StudioLocation => {
    const rest = isInside(pathname, base)
        ? pathname.slice(base.length).split("/").filter(Boolean)
        : [];
    const [first, second] = rest;

    if (first === "generators")
        return second ? { kind: "generator", generatorId: second } : { kind: "generators" };

    if (first && second) return { kind: "testcase", clusterId: first, testcaseId: second };

    if (first) return { kind: "cluster", clusterId: first };

    return { kind: "root", view: studioView(params) };
};

/** The cluster the current location belongs to, if any. */
export const currentClusterId = (location: StudioLocation) =>
    location.kind === "cluster" || location.kind === "testcase" ? location.clusterId : undefined;
