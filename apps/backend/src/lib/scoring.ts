import { Cluster, Snowflake } from "@kontestis/models";

import { inArray } from "../database/postgres/criteria";
import { Repositories, RepositoryRegistry } from "../repositories/Repositories";

/**
 * Submissions, exam grades and the leaderboard all store points, so a change to a problem has to
 * reach every one of them. That goes for finished contests too, and the ratings follow.
 */
const recalculate = async (
    repositories: RepositoryRegistry,
    problemId: Snowflake,
    submissionIds: Snowflake[]
) => {
    const changes = await repositories.submissions.recalculate(submissionIds);

    await repositories.exam_final_submissions.followSubmissions(changes);
    await repositories.contest_members.refreshScores(problemId);

    const problem = await repositories.problems.selectOne(["contest_id"], { id: problemId });

    if (problem) await repositories.contests.resultsChanged(problem.contest_id);
};

export const updateCluster = (cluster: Cluster, changes: Partial<Cluster>) =>
    Repositories.transaction(async (repositories) => {
        await repositories.problems.lock(cluster.problem_id);

        const previous = await repositories.clusters.selectOne(["awarded_score", "is_sample"], {
            id: cluster.id,
        });

        if (!previous) return;

        await repositories.clusters.update(changes, { id: cluster.id });

        const { awarded_score: points = previous.awarded_score, is_sample = previous.is_sample } =
            changes;

        if (points === previous.awarded_score && is_sample === previous.is_sample) return;

        await repositories.cluster_submissions.rescale(cluster.id, previous.awarded_score, points);
        await recalculate(
            repositories,
            cluster.problem_id,
            await repositories.submissions.selectIdsAffectedByCluster(
                cluster.problem_id,
                cluster.id
            )
        );
    });

export const deleteCluster = (cluster: Cluster) =>
    Repositories.transaction(async (repositories) => {
        await repositories.problems.lock(cluster.problem_id);

        const affected = await repositories.submissions.selectIdsAffectedByCluster(
            cluster.problem_id,
            cluster.id
        );
        const testcases = await repositories.testcases.select(["id"], { cluster_id: cluster.id });

        await repositories.testcase_submissions.delete("*", {
            testcase_id: inArray(...testcases.map((testcase) => testcase.id)),
        });
        await repositories.cluster_submissions.delete("*", { cluster_id: cluster.id });
        await repositories.testcases.delete("*", { cluster_id: cluster.id });
        await repositories.clusters.delete("*", { id: cluster.id });

        await recalculate(repositories, cluster.problem_id, affected);
    });
