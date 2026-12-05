import type { Cluster, Testcase } from "@kontestis/models";
import { useQueries, useQuery } from "@tanstack/react-query";

import { problemQueries } from "@/api/problems";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";

/** A cluster whose testcases (some of them) take their input from one generator. */
export type GeneratorUse = {
    cluster: Cluster;
    /** Position of the cluster in the problem, for its "Cluster #n" name. */
    index: number;
    testcases: Testcase[];
};

/**
 * Which clusters each generator of a problem feeds. A generator is only worth something through
 * the testcases built with it, and after editing one those are the clusters to regenerate. Reads
 * the cluster and testcase lists the studio tree already keeps loaded.
 */
export const useGeneratorUsage = (problemId: bigint) => {
    const { data: clusters } = useQuery(pollingClusters(problemId));
    const lists = useQueries({
        queries: (clusters ?? []).map((cluster) => problemQueries.testcases(problemId, cluster.id)),
    }).map((result) => result.data);

    return {
        loading: !clusters || lists.includes(undefined),
        usesOf: (generatorId: bigint): GeneratorUse[] =>
            (clusters ?? []).flatMap((cluster, index) => {
                const testcases = (lists[index] ?? []).filter(
                    (testcase) =>
                        testcase.input_type === "generator" && testcase.generator_id === generatorId
                );

                return testcases.length > 0 ? [{ cluster, index, testcases }] : [];
            }),
    };
};
