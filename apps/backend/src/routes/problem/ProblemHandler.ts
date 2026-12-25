import { ContestMemberPermissions, Problem } from "@kontestis/models";
import { Type } from "@sinclair/typebox";
import { Router } from "express";
import { StatusCodes } from "http-status-codes";

import { SafeError } from "../../errors/SafeError";
import { extractContest } from "../../extractors/extractContest";
import { extractModifiableContest } from "../../extractors/extractModifiableContest";
import { extractModifiableProblem } from "../../extractors/extractModifiableProblem";
import { extractProblem } from "../../extractors/extractProblem";
import { extractUser } from "../../extractors/extractUser";
import { generateSnowflake } from "../../lib/snowflake";
import { canViewPrivateContestData, listContestsWithVisibleProblems } from "../../lib/visibility";
import { useValidation } from "../../middlewares/useValidation";
import { hasContestPermission } from "../../preconditions/hasPermission";
import { Repositories } from "../../repositories/Repositories";
import { EvaluationLanguageSchema } from "../../utils/evaluation.schema";
import { R } from "../../utils/remeda";
import { respond } from "../../utils/response";
import ClusterHandler from "./cluster/ClusterHandler";
import GeneratorHandler from "./generator/GeneratorHandler";

const ProblemHandler = Router();

ProblemHandler.use("/:problem_id/cluster", ClusterHandler);
ProblemHandler.use("/:problem_id/generator", GeneratorHandler);

const ProblemSchema = Type.Object({
    title: Type.String(),
    description: Type.String(),
    evaluation_variant: Type.Union([
        Type.Literal("plain"),
        Type.Literal("checker"),
        Type.Literal("interactive"),
        Type.Literal("output-only"),
    ]),
    evaluation_language: EvaluationLanguageSchema,
    evaluation_script: Type.Optional(Type.String()),
    time_limit_millis: Type.Number({ minimum: 50, maximum: 10_000 }),
    memory_limit_megabytes: Type.Number({ minimum: 32, maximum: 10_240 }),
    solution_language: EvaluationLanguageSchema,
    solution_code: Type.String(),
    tags: Type.Optional(Type.Array(Type.String())),
});

ProblemHandler.post("/:contest_id", useValidation(ProblemSchema), async (req, res) => {
    const contest = await extractModifiableContest(req);

    if (
        req.body.evaluation_variant !== "plain" &&
        (req.body.evaluation_script === undefined || !req.body.evaluation_language)
    )
        throw new SafeError(StatusCodes.BAD_REQUEST);

    const problem: Problem = {
        id: generateSnowflake(),
        contest_id: contest.id,
        title: req.body.title,
        description: req.body.description,
        evaluation_variant: req.body.evaluation_variant,
        evaluation_script: req.body.evaluation_script ?? "",
        evaluation_language: req.body.evaluation_language ?? "python",
        time_limit_millis: req.body.time_limit_millis,
        memory_limit_megabytes: req.body.memory_limit_megabytes,
        solution_language: req.body.solution_language,
        solution_code: req.body.solution_code,
        tags: req.body.tags ?? [],
        legacy_evaluation: false,
    };

    await Repositories.problems.insert(problem);

    return respond(res, StatusCodes.OK, problem);
});

// eslint-disable-next-line sonarjs/no-duplicate-string
ProblemHandler.delete("/:problem_id", async (req, res) => {
    const problem = await extractModifiableProblem(req);

    await Repositories.transaction(async (repositories) => {
        // evaluations lock the problem before the contest, and the rating task the contest before
        //  it changes problems
        await repositories.problems.lock(problem.id);
        await repositories.contests.resultsChanged(problem.contest_id);
        await repositories.problems.delete("*", { id: problem.id });
        await repositories.contest_members.deleteScores(problem.id);
        await repositories.exam_final_submissions.deleteForProblem(problem.id);
    });

    const clusters = await Repositories.clusters.select("*", {
        problem_id: problem.id,
    });

    await Repositories.clusters.delete("*", { problem_id: problem.id });

    await Promise.all(
        clusters.map((cluster) =>
            Repositories.testcases.delete("*", {
                cluster_id: cluster.id,
            })
        )
    );

    const submissions = await Repositories.submissions.select("*", {
        problem_id: problem.id,
    });

    await Repositories.submissions.delete("*", {
        problem_id: problem.id,
    });

    await Promise.all(
        submissions.map(async (submission) => {
            const clusterSubmissions = await Repositories.cluster_submissions.select("*", {
                submission_id: submission.id,
            });

            await Repositories.cluster_submissions.delete("*", {
                submission_id: submission.id,
            });

            await Promise.all(
                clusterSubmissions.map((submission) =>
                    Repositories.testcase_submissions.delete("*", {
                        cluster_submission_id: submission.id,
                    })
                )
            );
        })
    );

    return respond(res, StatusCodes.OK);
});

ProblemHandler.patch("/:problem_id", useValidation(ProblemSchema), async (req, res) => {
    const problem = await extractModifiableProblem(req);

    if (
        req.body.evaluation_variant !== "plain" &&
        (req.body.evaluation_script === undefined || !req.body.evaluation_language)
    )
        throw new SafeError(StatusCodes.BAD_REQUEST);

    await Repositories.problems.update(
        {
            title: req.body.title,
            description: req.body.description,
            time_limit_millis: req.body.time_limit_millis,
            memory_limit_megabytes: req.body.memory_limit_megabytes,
            evaluation_variant: req.body.evaluation_variant,
            evaluation_language: req.body.evaluation_language,
            evaluation_script: req.body.evaluation_script,
            solution_language: req.body.solution_language,
            solution_code: req.body.solution_code,
            tags: req.body.tags ?? [],
        },
        { id: problem.id }
    );

    return respond(res, StatusCodes.OK);
});

const GetSchema = Type.Object({
    contest_id: Type.String(),
});

ProblemHandler.get("/", useValidation(GetSchema, { query: true }), async (req, res) => {
    if (!/^\d+$/.test(req.query.contest_id)) throw new SafeError(StatusCodes.BAD_REQUEST);

    const contest = await extractContest(req, BigInt(req.query.contest_id));

    // problems of one contest share visibility, so it is checked once instead of per problem
    const canViewPrivate =
        (await hasContestPermission(req, ContestMemberPermissions.VIEW_PRIVATE, contest.id)) ||
        (await canViewPrivateContestData(req, contest));

    if (!canViewPrivate && contest.start_time.getTime() > Date.now())
        return respond(res, StatusCodes.OK, []);

    const problems = await Repositories.problems.selectForContestWithScore(contest.id);

    return respond(
        res,
        StatusCodes.OK,
        canViewPrivate
            ? problems
            : problems.map((problem) =>
                  R.omit(problem, [
                      "evaluation_language",
                      "evaluation_script",
                      "solution_language",
                      "solution_code",
                  ])
              )
    );
});

ProblemHandler.get("/summaries", async (req, res) => {
    const user = await extractUser(req);
    const contests = await listContestsWithVisibleProblems(req);

    return respond(
        res,
        StatusCodes.OK,
        await Repositories.problems.selectSummaries(
            contests.map((contest) => contest.id),
            user.id
        )
    );
});

ProblemHandler.get("/scores", async (req, res) => {
    const user = await extractUser(req);

    const submissions = await Repositories.submissions.select("*", {
        user_id: user.id,
    });

    const problemScores: Record<string, number> = {};

    for (const submission of submissions) {
        problemScores[submission.problem_id.toString()] = Math.max(
            submission.awarded_score,
            problemScores[submission.problem_id.toString()] ?? 0
        );
    }

    return respond(res, StatusCodes.OK, problemScores);
});

ProblemHandler.get("/score/:problem_id", async (req, res) => {
    const user = await extractUser(req);
    const problem = await extractProblem(req);

    const submissions = await Repositories.submissions.select("*", {
        user_id: user.id,
        problem_id: problem.id,
    });

    let score = 0;

    for (const submission of submissions) score = Math.max(score, submission.awarded_score);

    return respond(res, StatusCodes.OK, {
        score,
    });
});

ProblemHandler.get("/:problem_id", async (req, res) => {
    const problem = await extractProblem(req);

    const clusters = await Repositories.clusters.select(["awarded_score"], {
        problem_id: problem.id,
    });
    const score = clusters.reduce((accumulator, current) => accumulator + current.awarded_score, 0);

    return respond(res, StatusCodes.OK, R.addProp(problem, "score", score));
});

export default ProblemHandler;
