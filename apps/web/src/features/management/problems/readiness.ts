import type { Cluster, GeneratorState, Testcase } from "@kontestis/models";
import type { TFunction } from "i18next";

import type { VisibleProblem } from "@/api/problems";
import { viewPath } from "@/features/management/problems/studioPaths";

/** `idle` is a check that cannot be judged yet because data is still loading. */
export type CheckTone = "ok" | "partial" | "bad" | "pending" | "idle";

export type ReadinessCheck = {
    id: "statement" | "tests" | "generation" | "solution" | "checker";
    tone: CheckTone;
    label: string;
    /** What is missing — or, when the check passes, what is there. */
    detail: string;
    /** Where it is fixed. */
    href: string;
};

export type ReadinessStatus = "ready" | "attention" | "blocked" | "generating" | "loading";

export type Readiness = {
    status: ReadinessStatus;
    /** One line for a list row: the first thing that needs the author, or "Ready". */
    headline: string;
    checks: ReadinessCheck[];
    clusters?: number;
    testcases?: number;
    hasSamples: boolean;
};

export type ReadinessInput = {
    problem: VisibleProblem;
    /** The problem's studio root. */
    base: string;
    /** `undefined` while loading. */
    clusters: Cluster[] | undefined;
    /** cluster id -> its testcases, missing while loading */
    testcases: Map<string, Testcase[] | undefined>;
    t: TFunction;
};

const ERROR_STATES = new Set<GeneratorState>([
    "generator-error",
    "validation-error",
    "solution-error",
]);

export const isErrorState = (state: GeneratorState) => ERROR_STATES.has(state);

/** How a generation state reads as a signal tone. */
export const stateTone = (state: GeneratorState): Exclude<CheckTone, "idle"> => {
    if (state === "ready") return "ok";

    if (state === "pending") return "pending";

    return isErrorState(state) ? "bad" : "partial";
};

type Check = (input: ReadinessInput) => ReadinessCheck | undefined;

const checkStatement: Check = ({ problem, base, t }) => {
    const words = problem.description.trim().split(/\s+/).filter(Boolean).length;

    return {
        id: "statement",
        label: t("managementProblems.readiness.statement.label"),
        tone: words > 0 ? "ok" : "bad",
        detail:
            words > 0
                ? t("managementProblems.readiness.statement.ok", { count: words })
                : t("managementProblems.readiness.statement.missing"),
        href: viewPath(base, "statement"),
    };
};

const testcaseLists = ({ clusters, testcases }: ReadinessInput) =>
    (clusters ?? []).map((cluster) => testcases.get(cluster.id.toString()));

const checkTests: Check = (input) => {
    const { clusters, base, t } = input;
    const common = {
        id: "tests" as const,
        label: t("managementProblems.readiness.tests.label"),
        href: viewPath(base, "tests"),
    };

    if (!clusters)
        return { ...common, tone: "idle", detail: t("managementProblems.readiness.checking") };

    if (clusters.length === 0)
        return {
            ...common,
            tone: "bad",
            detail: t("managementProblems.readiness.tests.noClusters"),
        };

    const lists = testcaseLists(input);

    if (lists.includes(undefined))
        return { ...common, tone: "idle", detail: t("managementProblems.readiness.checking") };

    const empty = clusters.findIndex((_, index) => lists[index]?.length === 0);

    if (empty !== -1)
        return {
            ...common,
            tone: "bad",
            detail: t("managementProblems.readiness.tests.emptyCluster", { index: empty + 1 }),
            href: `${base}/${clusters[empty].id}`,
        };

    if (clusters.every((cluster) => cluster.awarded_score <= 0))
        return {
            ...common,
            tone: "partial",
            detail: t("managementProblems.readiness.tests.noPoints"),
        };

    return {
        ...common,
        tone: "ok",
        detail: `${t("managementProblems.clusters.count", { count: clusters.length })} · ${t(
            "managementProblems.clusters.testcases",
            { count: lists.reduce((sum, list) => sum + (list?.length ?? 0), 0) }
        )}`,
    };
};

const checkGeneration: Check = ({ clusters, base, t }) => {
    // nothing to generate without clusters; the tests check already says so
    if (!clusters || clusters.length === 0) return undefined;

    const common = {
        id: "generation" as const,
        label: t("managementProblems.readiness.generation.label"),
        href: viewPath(base, "tests"),
    };
    const failed = clusters.filter((cluster) => isErrorState(cluster.status));

    if (failed.length > 0)
        return {
            ...common,
            tone: "bad",
            detail: t("managementProblems.readiness.generation.failed", { count: failed.length }),
            href: `${base}/${failed[0].id}`,
        };

    if (clusters.some((cluster) => cluster.status === "pending"))
        return {
            ...common,
            tone: "pending",
            detail: t("managementProblems.readiness.generation.pending"),
        };

    const stale = clusters.filter((cluster) => cluster.status !== "ready").length;

    return stale > 0
        ? {
              ...common,
              tone: "partial",
              detail: t("managementProblems.readiness.generation.stale", { count: stale }),
          }
        : { ...common, tone: "ok", detail: t("managementProblems.readiness.generation.ok") };
};

const checkSolution: Check = (input) => {
    const { problem, base, t } = input;
    const common = {
        id: "solution" as const,
        label: t("managementProblems.readiness.solution.label"),
        href: viewPath(base, "solution"),
    };

    if (problem.solution_code?.trim())
        return {
            ...common,
            tone: "ok",
            detail: t("managementProblems.readiness.solution.ok", {
                language: t(`programmingLanguages.${problem.solution_language ?? "python"}`),
            }),
        };

    // expected outputs marked "auto" are produced by running the reference solution
    const dependants = testcaseLists(input)
        .flatMap((list) => list ?? [])
        .filter((testcase) => testcase.output_type === "auto").length;

    return dependants > 0
        ? {
              ...common,
              tone: "bad",
              detail: t("managementProblems.readiness.solution.needed", { count: dependants }),
          }
        : {
              ...common,
              tone: "partial",
              detail: t("managementProblems.readiness.solution.missing"),
          };
};

const checkChecker: Check = ({ problem, base, t }) => {
    if (problem.evaluation_variant === "plain") return undefined;

    const written = !!problem.evaluation_script?.trim();

    return {
        id: "checker",
        label: t("managementProblems.readiness.checker.label"),
        tone: written ? "ok" : "bad",
        detail: written
            ? t(`evaluationVariants.${problem.evaluation_variant}`)
            : t("managementProblems.readiness.checker.missing"),
        href: viewPath(base, "setup"),
    };
};

const statusOf = (checks: ReadinessCheck[]): ReadinessStatus => {
    const has = (tone: CheckTone) => checks.some((check) => check.tone === tone);

    if (has("bad")) return "blocked";

    if (has("idle")) return "loading";

    if (has("pending")) return "generating";

    return has("partial") ? "attention" : "ready";
};

/** Everything a problem needs before contestants can be judged on it. */
export const readinessOf = (input: ReadinessInput): Readiness => {
    const { clusters, t } = input;
    const checks = [checkStatement, checkTests, checkGeneration, checkSolution, checkChecker]
        .map((check) => check(input))
        .filter((check): check is ReadinessCheck => check !== undefined);
    const status = statusOf(checks);
    const lists = testcaseLists(input);
    // the worst problem first: something broken outranks something merely unfinished
    const urgent =
        checks.find((check) => check.tone === "bad") ??
        checks.find((check) => check.tone === "partial");

    return {
        status,
        checks,
        headline:
            status === "ready" || status === "generating" || status === "loading"
                ? t(`managementProblems.readiness.status.${status}`)
                : urgent?.detail ?? "",
        clusters: clusters?.length,
        testcases: lists.includes(undefined)
            ? undefined
            : lists.reduce((sum, list) => sum + (list?.length ?? 0), 0),
        hasSamples: (clusters ?? []).some((cluster) => cluster.is_sample),
    };
};

/** Text colour of a check tone. */
export const toneText: Record<CheckTone, string> = {
    ok: "text-ok",
    partial: "text-partial",
    bad: "text-bad",
    pending: "text-pending",
    idle: "text-muted-foreground",
};

/** Solid fill of a check tone. */
export const toneFill: Record<CheckTone, string> = {
    ok: "bg-ok",
    partial: "bg-partial",
    bad: "bg-bad",
    pending: "bg-pending",
    idle: "bg-muted-foreground/30",
};

/** Tinted chip (border, background and text) of a check tone. */
export const toneSoft: Record<CheckTone, string> = {
    ok: "border-ok/30 bg-ok/12 text-ok",
    partial: "border-partial/30 bg-partial/12 text-partial",
    bad: "border-bad/30 bg-bad/12 text-bad",
    pending: "border-pending/30 bg-pending/12 text-pending",
    idle: "border-border bg-muted text-muted-foreground",
};

/** The tone a whole problem reads as. */
export const statusTone: Record<ReadinessStatus, CheckTone> = {
    ready: "ok",
    attention: "partial",
    blocked: "bad",
    generating: "pending",
    loading: "idle",
};
