import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
    problemSubmissions,
    ProblemSubmissionsTable,
} from "@/features/management/problems/ProblemSubmissionsTable";
import { useStudio } from "@/features/management/problems/studio";
import { StudioHeader } from "@/features/management/problems/StudioHeader";
import { cn } from "@/lib/utils";

/**
 * Everything that was submitted to the problem, with the three numbers an author looks for
 * first — how many tried, how many runs, how many of them were accepted — and rejudging for
 * when the tests or the checker changed after the fact.
 */
export const SubmissionsView = () => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const { data } = useQuery(problemSubmissions(problem.id));

    const stats = [
        {
            key: "people",
            value: data ? new Set(data.map((it) => it.user_id.toString())).size : undefined,
        },
        { key: "total", value: data?.length },
        {
            key: "accepted",
            value: data?.filter((it) => it.verdict === "accepted").length,
            className: "text-ok",
        },
    ] as const;

    return (
        <div className="flex flex-col gap-4">
            <StudioHeader title={t("managementProblems.views.submissions")} />
            <dl className="flex flex-wrap gap-x-10 gap-y-3 px-1">
                {stats.map((stat) => (
                    <div key={stat.key} className="flex flex-col gap-1">
                        <dt className="eyebrow">
                            {t(`managementProblems.submissions.stats.${stat.key}`)}
                        </dt>
                        <dd
                            className={cn(
                                "font-mono text-2xl leading-none font-semibold tabular-nums",
                                "className" in stat && stat.value ? stat.className : undefined
                            )}
                        >
                            {stat.value ?? "–"}
                        </dd>
                    </div>
                ))}
            </dl>
            <ProblemSubmissionsTable
                problemId={problem.id}
                maxScore={problem.score}
                canRejudge={canEdit}
            />
        </div>
    );
};
