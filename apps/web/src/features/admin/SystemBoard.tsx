import type { KubernetesSystemMetrics, SystemMetrics } from "@kontestis/models";
import { ServerCrash } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Ring } from "@/components/common/Ring";
import { Skeleton } from "@/components/ui/skeleton";
import { LiveChart, type LiveSeries } from "@/features/admin/charts";
import {
    CPU_LIMITS,
    cpuPercent,
    gib,
    type Level,
    levelOf,
    levelText,
    levelVar,
    MEMORY_LIMITS,
    memoryPercent,
    type UsageSample,
    useSystemMetrics,
    useUsageHistory,
} from "@/features/admin/metrics";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const POLL_MS = 1000;
const HISTORY = 60;

const Gauge = ({
    label,
    percent,
    level,
    detail,
    samples,
    series,
}: {
    label: string;
    percent: number;
    level: Level;
    detail: ReactNode;
    samples: UsageSample[];
    series: LiveSeries[];
}) => {
    const { t } = useTranslation();
    const latest = samples.at(-1);

    return (
        <section className="panel flex min-w-0 flex-col gap-3 p-4">
            <header className="flex items-center justify-between gap-2">
                <h3 className="eyebrow">{label}</h3>
                {level !== "ok" && (
                    <span className={cn("text-xs font-medium", levelText[level])}>
                        {t(`admin.health.${level}`)}
                    </span>
                )}
            </header>
            <div className="flex items-center gap-3.5">
                <Ring ratio={percent / 100} size={56} stroke={6} color={levelVar[level]} />
                <div className="flex min-w-0 flex-col">
                    <span className="font-mono text-3xl leading-none font-semibold tabular-nums">
                        {percent.toFixed(1)}
                        <span className="text-muted-foreground text-base font-normal">%</span>
                    </span>
                    <span className="text-muted-foreground mt-1.5 truncate font-mono text-xs tabular-nums">
                        {detail}
                    </span>
                </div>
            </div>
            <LiveChart samples={samples} series={series} />
            {series.length > 1 && (
                <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {series.map((it) => (
                        <li key={it.key} className="flex items-center gap-1.5">
                            <span
                                className="size-2 rounded-[2px]"
                                style={{ background: it.color }}
                            />
                            {it.label}
                            <span className="text-foreground font-mono tabular-nums">
                                {(latest?.[it.key] ?? 0).toFixed(1)}%
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5">
        <dt className="text-muted-foreground shrink-0 text-sm">{label}</dt>
        <dd className="min-w-0 truncate text-right font-mono text-sm tabular-nums">{children}</dd>
    </div>
);

/** What the readings are readings of: the box (or cluster) and how big it is. */
const Host = ({ metrics }: { metrics: SystemMetrics }) => {
    const { t } = useTranslation();
    const kubernetes = metrics.type === "kubernetes";

    return (
        <section className="panel flex h-full min-w-0 flex-col overflow-hidden">
            <h3 className="eyebrow px-4 pt-4 pb-1.5">
                {t(kubernetes ? "admin.system.cluster" : "admin.system.server")}
            </h3>
            <dl className="divide-y">
                {metrics.type === "raw" ? (
                    <>
                        <Fact label={t("admin.system.hostname")}>
                            <span title={metrics.hostname}>{metrics.hostname}</span>
                        </Fact>
                        <Fact label={t("admin.system.operatingSystem")}>
                            <span title={metrics.osPrettyName}>{metrics.osPrettyName}</span>
                        </Fact>
                    </>
                ) : (
                    <>
                        <Fact label={t("admin.system.replicas")}>{metrics.kubeData.appScale}</Fact>
                        <Fact label={t("admin.system.nodes")}>{metrics.kubeData.nodes.length}</Fact>
                    </>
                )}
                <Fact label={t("admin.system.cores")}>{metrics.cpus}</Fact>
                <Fact label={t("admin.system.memory")}>
                    {t("admin.system.gib", { size: gib(metrics.memoryMegabytes).toFixed(1) })}
                </Fact>
            </dl>
        </section>
    );
};

/** A reading along a table row: the number, and a bar that takes the signal colour when high. */
const Meter = ({ percent, level }: { percent: number; level: Level }) => (
    <span className="flex w-24 shrink-0 flex-col gap-1 sm:w-32">
        <span className="font-mono text-xs tabular-nums">{percent.toFixed(1)}%</span>
        <span className="bg-muted block h-[3px] overflow-hidden rounded-full">
            <span
                className="block h-full rounded-full"
                style={{
                    width: `${Math.min(100, percent)}%`,
                    background: level === "ok" ? "var(--primary)" : levelVar[level],
                }}
            />
        </span>
    </span>
);

const ColumnLabels = ({ first, columns }: { first: string; columns: string[] }) => (
    <div className="eyebrow bg-muted/40 flex items-center gap-4 px-4 py-2">
        <span className="min-w-0 flex-1">{first}</span>
        {columns.map((column) => (
            <span key={column} className="w-24 shrink-0 sm:w-32">
                {column}
            </span>
        ))}
    </div>
);

/** On Kubernetes the cluster totals hide which node is hot and which replica is leaking. */
const Cluster = ({ metrics }: { metrics: KubernetesSystemMetrics }) => {
    const { t } = useTranslation();
    const { nodes, pods, sisterPodNames } = metrics.kubeData;
    const usage = new Map(pods.map((pod) => [pod.name, pod]));
    const columns = [t("admin.system.cpu"), t("admin.system.memory")];

    return (
        <div className="grid gap-4 lg:grid-cols-2">
            <section className="panel min-w-0 divide-y overflow-hidden">
                <ColumnLabels first={t("admin.system.nodes")} columns={columns} />
                {nodes.map((node) => (
                    <div key={node.name} className="flex items-center gap-4 px-4 py-2.5">
                        <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate font-mono text-sm" title={node.name}>
                                {node.name}
                            </span>
                            <span className="text-muted-foreground truncate text-xs">
                                {t("admin.system.nodeSize", {
                                    os: node.osPrettyName,
                                    cores: node.cpus,
                                    size: gib(node.memoryMegabytes).toFixed(0),
                                })}
                            </span>
                        </span>
                        <Meter
                            percent={cpuPercent(node)}
                            level={levelOf(cpuPercent(node), CPU_LIMITS)}
                        />
                        <Meter
                            percent={memoryPercent(node)}
                            level={levelOf(memoryPercent(node), MEMORY_LIMITS)}
                        />
                    </div>
                ))}
            </section>
            <section className="panel min-w-0 divide-y overflow-hidden">
                <ColumnLabels first={t("admin.system.replicas")} columns={columns} />
                {sisterPodNames.map((name) => {
                    const pod = usage.get(name);

                    return (
                        <div key={name} className="flex items-center gap-4 px-4 py-2.5">
                            <span
                                className="min-w-0 flex-1 truncate font-mono text-sm"
                                title={name}
                            >
                                {name}
                            </span>
                            <span className="w-24 shrink-0 font-mono text-xs tabular-nums sm:w-32">
                                {pod
                                    ? t("admin.system.coresUsed", {
                                          cores: (pod.cpuUsage / 100).toFixed(2),
                                      })
                                    : "–"}
                            </span>
                            <span className="w-24 shrink-0 font-mono text-xs tabular-nums sm:w-32">
                                {pod
                                    ? t("admin.system.mib", {
                                          size: Math.round(pod.memoryUsageMegabytes),
                                      })
                                    : "–"}
                            </span>
                        </div>
                    );
                })}
            </section>
        </div>
    );
};

const Readings = ({ metrics, samples }: { metrics: SystemMetrics; samples: UsageSample[] }) => {
    const { t } = useTranslation();
    const kubernetes = metrics.type === "kubernetes";
    const cpu = cpuPercent(metrics);
    const memory = memoryPercent(metrics);

    // on Kubernetes the cluster's line is joined by the share Kontestis itself takes
    const series = (key: "cpu" | "memory", app: "appCpu" | "appMemory"): LiveSeries[] =>
        kubernetes
            ? [
                  { key, label: t("admin.system.wholeCluster"), color: "var(--chart-1)" },
                  { key: app, label: t("common.appName"), color: "var(--chart-2)" },
              ]
            : [{ key, label: t(`admin.system.${key}`), color: "var(--chart-1)" }];

    return (
        <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_minmax(0,0.8fr)]">
                <Gauge
                    label={t("admin.system.cpu")}
                    percent={cpu}
                    level={levelOf(cpu, CPU_LIMITS)}
                    detail={t("admin.system.coresBusy", {
                        busy: (metrics.cpuUsage / 100).toFixed(2),
                        count: metrics.cpus,
                    })}
                    samples={samples}
                    series={series("cpu", "appCpu")}
                />
                <Gauge
                    label={t("admin.system.memory")}
                    percent={memory}
                    level={levelOf(memory, MEMORY_LIMITS)}
                    detail={t("admin.system.memoryUsed", {
                        used: gib(metrics.memoryUsageMegabytes).toFixed(1),
                        total: gib(metrics.memoryMegabytes).toFixed(1),
                    })}
                    samples={samples}
                    series={series("memory", "appMemory")}
                />
                <div className="md:col-span-2 lg:col-span-1">
                    <Host metrics={metrics} />
                </div>
            </div>
            {metrics.type === "kubernetes" && <Cluster metrics={metrics} />}
        </>
    );
};

/**
 * Is the machine all right? Processor and memory as a reading, a level and the last minute of
 * history, next to what machine it is. Polled every second while this page is open — a judge
 * queue backing up shows here first.
 */
export const SystemBoard = () => {
    const { t } = useTranslation();
    const { data: metrics, dataUpdatedAt, isError } = useSystemMetrics(POLL_MS);
    const samples = useUsageHistory(metrics, dataUpdatedAt, HISTORY);

    return (
        <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 px-1">
                <h2 className="eyebrow">{t("admin.system.title")}</h2>
                {metrics && (
                    <span
                        className={cn(
                            "flex items-center gap-1.5 text-xs",
                            isError ? "text-bad" : "text-muted-foreground"
                        )}
                    >
                        <span
                            className={cn(
                                "size-1.5 rounded-full",
                                isError ? "bg-bad" : "bg-ok animate-breathe"
                            )}
                        />
                        {isError
                            ? t("admin.system.stale", {
                                  time: formatTime(new Date(dataUpdatedAt)),
                              })
                            : t("admin.system.live")}
                    </span>
                )}
            </div>
            {metrics ? (
                <div className="flex flex-col gap-4">
                    <Readings metrics={metrics} samples={samples} />
                </div>
            ) : isError ? (
                <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
                    <ServerCrash className="text-bad size-8" />
                    <p className="text-foreground font-medium">{t("admin.system.unavailable")}</p>
                    <p className="max-w-sm text-sm">{t("admin.system.unavailableHint")}</p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_minmax(0,0.8fr)]">
                    <Skeleton className="h-64 rounded-xl" />
                    <Skeleton className="h-64 rounded-xl" />
                    <Skeleton className="h-64 rounded-xl md:col-span-2 lg:col-span-1" />
                </div>
            )}
        </section>
    );
};
