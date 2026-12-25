import { AdminPermissions, DashboardOverview } from "@kontestis/models";
import { Type } from "@sinclair/typebox";
import { Router } from "express";
import { StatusCodes } from "http-status-codes";
import { hasPermission } from "permissio";

import { inArray } from "../../database/postgres/criteria";
import { SafeError } from "../../errors/SafeError";
import { extractCurrentOrganisation } from "../../extractors/extractOrganisation";
import { extractUser } from "../../extractors/extractUser";
import { Influx } from "../../influx/Influx";
import { listContestsWithVisibleProblems, listVisibleContests } from "../../lib/visibility";
import { useValidation } from "../../middlewares/useValidation";
import { Repositories } from "../../repositories/Repositories";
import { respond } from "../../utils/response";
import { eloOverTime, fillIfEmpty } from "../../utils/stats";
import { BooleanStringSchema } from "../../utils/types";
import { AdminStatsHandler } from "./AdminStatsHandler";
import { RangeQuerySchema } from "./schemas";

const StatsHandler = Router();

StatsHandler.use(
    "/admin",
    async (req, _, next) => {
        const user = await extractUser(req);

        if (!hasPermission(user.permissions, AdminPermissions.ADMIN))
            throw new SafeError(StatusCodes.FORBIDDEN);

        next();
    },
    AdminStatsHandler
);

StatsHandler.get("/elo", useValidation(RangeQuerySchema, { query: true }), async (req, res) => {
    const user = await extractUser(req);
    const organisation = await extractCurrentOrganisation(req);

    const { range } = req.query;

    const history = await Repositories.organisation_members.selectEloHistory(
        organisation.id,
        user.id
    );

    respond(res, StatusCodes.OK, eloOverTime(history, range));
});

StatsHandler.get(
    "/submissions",
    useValidation(
        Type.Object({
            accepted: Type.Optional(BooleanStringSchema),
        }),
        { query: true }
    ),
    async (req, res) => {
        const user = await extractUser(req);
        const organisation = await extractCurrentOrganisation(req);

        const { accepted } = req.query;

        respond(
            res,
            StatusCodes.OK,
            fillIfEmpty(
                await Influx.aggregateCountPerWindow(
                    "submissions",
                    "1d",
                    {
                        userId: user.id.toString(),
                        orgId: organisation.id.toString(),
                        successful: !accepted || accepted === "false" ? undefined : accepted,
                    },
                    "-1y"
                ),
                "count",
                "30d",
                365
            )
        );
    }
);

StatsHandler.get("/overview", async (req, res) => {
    const user = await extractUser(req);
    const contests = await listVisibleContests(req);
    const now = Date.now();

    const problemContests = await listContestsWithVisibleProblems(req);
    const problems = await Repositories.problems.select(["id"], {
        contest_id: inArray(...problemContests.map((contest) => contest.id)),
    });

    const counts = await Repositories.submissions.countForUser(
        user.id,
        problems.map((problem) => problem.id)
    );

    const overview: DashboardOverview = {
        contests: contests.length,
        running_contests: contests.filter(
            (contest) =>
                contest.start_time.getTime() <= now &&
                contest.start_time.getTime() + contest.duration_seconds * 1000 >= now
        ).length,
        upcoming_contests: contests.filter((contest) => contest.start_time.getTime() > now).length,
        problems: problems.length,
        ...counts,
    };

    respond(res, StatusCodes.OK, overview);
});

export { StatsHandler };
