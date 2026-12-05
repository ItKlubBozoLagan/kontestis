import type { Testcase } from "@kontestis/models";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { problemQueries, type VisibleProblem } from "@/api/problems";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import { type Readiness, readinessOf } from "@/features/management/problems/readiness";
import { problemPath } from "@/features/management/problems/studioPaths";

/**
 * Readiness of each given problem (by id), from its clusters and their testcases. The queries
 * are the ones the studio itself uses, so the board and the tree stay in step with edits, and
 * clusters are polled while they are being generated.
 */
export const useReadiness = (contestId: bigint, problems: VisibleProblem[]) => {
    const { t } = useTranslation();
    const clusterLists = useQueries({
        queries: problems.map((problem) => pollingClusters(problem.id)),
    }).map((result) => result.data);
    const owned = clusterLists.flatMap((clusters, index) =>
        (clusters ?? []).map((cluster) => ({ cluster, problem: problems[index] }))
    );
    const testcaseLists = useQueries({
        queries: owned.map(({ cluster, problem }) =>
            problemQueries.testcases(problem.id, cluster.id)
        ),
    });
    const testcases = new Map<string, Testcase[] | undefined>(
        owned.map(({ cluster }, index) => [cluster.id.toString(), testcaseLists[index]?.data])
    );

    return new Map<string, Readiness>(
        problems.map((problem, index) => [
            problem.id.toString(),
            readinessOf({
                problem,
                base: problemPath(contestId, problem.id),
                clusters: clusterLists[index],
                testcases,
                t,
            }),
        ])
    );
};
