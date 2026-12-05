import type { ClusterSubmissionDetails } from "@kontestis/models";
import { useTranslation } from "react-i18next";

import { toneCell, toneText, verdictStyle } from "@/features/arena/verdict";
import { cn } from "@/lib/utils";

const byOrder = (a: ClusterSubmissionDetails, b: ClusterSubmissionDetails) =>
    Number(a.is_sample) === Number(b.is_sample)
        ? Number(a.order_number - b.order_number)
        : Number(b.is_sample) - Number(a.is_sample);

/**
 * A whole evaluation at a glance: one row per cluster, one cell per testcase. Shows *where* a
 * solution breaks (first cluster only? one stray timeout?) without opening anything. Passed
 * cells are solid, failed ones hollow and skipped ones a dot, so the picture does not depend on
 * telling green from red. With `reveal`, cells pop in one after another when a result arrives.
 */
export const ClusterMatrix = ({
    clusters,
    reveal = false,
    className,
}: {
    clusters: ClusterSubmissionDetails[];
    reveal?: boolean;
    className?: string;
}) => {
    const { t } = useTranslation();
    const sorted = [...clusters].sort(byOrder);
    let sampleIndex = 0;
    let clusterIndex = 0;
    let cell = 0;

    return (
        <ol className={cn("flex flex-col gap-1", className)}>
            {sorted.map((cluster) => {
                const label = cluster.is_sample ? `S${++sampleIndex}` : `${++clusterIndex}`;
                const { tone } = verdictStyle(cluster.verdict);
                const testcases = [...cluster.testcases].sort((a, b) =>
                    a.testcase_id > b.testcase_id ? 1 : -1
                );

                return (
                    <li key={cluster.id.toString()} className="flex items-center gap-2">
                        <span
                            className="text-muted-foreground w-6 shrink-0 text-right font-mono text-[11px]"
                            title={
                                cluster.is_sample
                                    ? t("submissions.body.sampleIndex", { index: sampleIndex })
                                    : t("submissions.body.clusterIndex", { index: clusterIndex })
                            }
                        >
                            {label}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-wrap gap-[3px]">
                            {testcases.length === 0 && (
                                <span
                                    role="img"
                                    className={cn("h-3 w-6 rounded-[3px]", toneCell[tone])}
                                    aria-label={t(`verdicts.${cluster.verdict}`, {
                                        defaultValue: cluster.verdict,
                                    })}
                                    title={t(`verdicts.${cluster.verdict}`, {
                                        defaultValue: cluster.verdict,
                                    })}
                                />
                            )}
                            {testcases.map((testcase, index) => {
                                const verdict = t(`verdicts.${testcase.verdict}`, {
                                    defaultValue: testcase.verdict,
                                });

                                return (
                                    <span
                                        key={testcase.id.toString()}
                                        role="img"
                                        className={cn(
                                            "size-3 rounded-[3px]",
                                            toneCell[verdictStyle(testcase.verdict).tone],
                                            reveal && "animate-pop"
                                        )}
                                        style={
                                            reveal
                                                ? {
                                                      animationDelay: `${Math.min(
                                                          cell++ * 18,
                                                          1200
                                                      )}ms`,
                                                  }
                                                : undefined
                                        }
                                        aria-label={`#${index + 1} ${verdict}`}
                                        title={`#${index + 1} · ${verdict} · ${
                                            testcase.time_used_millis
                                        } ms · ${testcase.memory_used_megabytes} MiB`}
                                    />
                                );
                            })}
                        </span>
                        {!cluster.is_sample && (
                            <span
                                className={cn(
                                    "shrink-0 font-mono text-[11px] tabular-nums",
                                    toneText[
                                        cluster.awarded_score >= cluster.max_score &&
                                        cluster.max_score > 0
                                            ? "ok"
                                            : cluster.awarded_score > 0
                                            ? "partial"
                                            : "muted"
                                    ]
                                )}
                            >
                                {cluster.awarded_score}
                                <span className="text-muted-foreground">/{cluster.max_score}</span>
                            </span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
};
