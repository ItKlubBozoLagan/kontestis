import type { BaseSystemMetrics, SystemMetrics } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { statsQueries } from "@/api/stats";

/** How much attention a reading deserves; the names are the signal colour tokens. */
export type Level = "ok" | "partial" | "bad";

type Limits = { warn: number; critical: number };

// a contest day is spiky: sustained load above these marks is what an operator should look at
export const CPU_LIMITS: Limits = { warn: 75, critical: 90 };
export const MEMORY_LIMITS: Limits = { warn: 90, critical: 97 };

export const levelOf = (percent: number, limits: Limits): Level =>
    percent >= limits.critical ? "bad" : percent >= limits.warn ? "partial" : "ok";

export const worst = (...levels: Level[]): Level =>
    levels.includes("bad") ? "bad" : levels.includes("partial") ? "partial" : "ok";

export const levelVar: Record<Level, string> = {
    ok: "var(--ok)",
    partial: "var(--partial)",
    bad: "var(--bad)",
};

export const levelText: Record<Level, string> = {
    ok: "text-ok",
    partial: "text-partial",
    bad: "text-bad",
};

export const levelDot: Record<Level, string> = {
    ok: "bg-ok",
    partial: "bg-partial",
    bad: "bg-bad",
};

/** `cpuUsage` is in percent of one core, so 173 on a 20 core machine is 8.65% of the machine. */
export const cpuPercent = (metrics: Pick<BaseSystemMetrics, "cpus" | "cpuUsage">) =>
    metrics.cpus > 0 ? metrics.cpuUsage / metrics.cpus : 0;

export const memoryPercent = (
    metrics: Pick<BaseSystemMetrics, "memoryMegabytes" | "memoryUsageMegabytes">
) =>
    metrics.memoryMegabytes > 0
        ? (metrics.memoryUsageMegabytes / metrics.memoryMegabytes) * 100
        : 0;

export const gib = (megabytes: number) => megabytes / 1024;

/** What the Kontestis pods use, as a share of the whole cluster. Kubernetes only. */
export const appUsage = (metrics: SystemMetrics) => {
    if (metrics.type !== "kubernetes") return undefined;

    const pods = metrics.kubeData.pods.reduce(
        (sum, pod) => ({
            cpuUsage: sum.cpuUsage + pod.cpuUsage,
            memoryUsageMegabytes: sum.memoryUsageMegabytes + pod.memoryUsageMegabytes,
        }),
        { cpuUsage: 0, memoryUsageMegabytes: 0 }
    );

    return {
        cpu: cpuPercent({ cpus: metrics.cpus, cpuUsage: pods.cpuUsage }),
        memory: memoryPercent({
            memoryMegabytes: metrics.memoryMegabytes,
            memoryUsageMegabytes: pods.memoryUsageMegabytes,
        }),
    };
};

export const systemLevel = (metrics: SystemMetrics) =>
    worst(levelOf(cpuPercent(metrics), CPU_LIMITS), levelOf(memoryPercent(metrics), MEMORY_LIMITS));

/** The machine's vitals, polled every `interval` ms (paused while the tab is in the background). */
export const useSystemMetrics = (interval: number) =>
    useQuery({ ...statsQueries.systemMetrics(), refetchInterval: interval });

export type UsageSample = {
    time: number;
    cpu: number;
    memory: number;
    /** The Kontestis pods' share, on Kubernetes. */
    appCpu?: number;
    appMemory?: number;
};

/** The last `size` readings, so the live charts have a past to draw. */
export const useUsageHistory = (
    metrics: SystemMetrics | undefined,
    updatedAt: number,
    size: number
) => {
    const [history, setHistory] = useState<UsageSample[]>([]);

    useEffect(() => {
        if (!metrics) return;

        const app = appUsage(metrics);

        setHistory((previous) =>
            [
                ...previous,
                {
                    time: updatedAt,
                    cpu: cpuPercent(metrics),
                    memory: memoryPercent(metrics),
                    ...(app && { appCpu: app.cpu, appMemory: app.memory }),
                },
            ].slice(-size)
        );
    }, [metrics, updatedAt, size]);

    return history;
};
