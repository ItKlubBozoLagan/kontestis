import { PermissionData } from "permissio";

import { Snowflake } from "./Snowflake";

export type ContestV1 = {
    id: Snowflake;
    admin_id: Snowflake;
    name: string;
    start_time: Date;
    duration_seconds: number;
    public: boolean;
};

export type ContestV2 = ContestV1 & {
    elo_applied: boolean;
};

export type ContestV3 = ContestV2 & {
    official: boolean;
};

export type ContestV4 = ContestV3 & {
    organisation_id: Snowflake;
};

export type ContestV5 = ContestV4 & {
    exam: boolean;
};

export type ContestV6 = ContestV5 & {
    join_code: string;
};

export type ContestV7 = ContestV6 & {
    require_edu_verification: boolean;
};

export type ContestV8 = ContestV7 & {
    show_leaderboard_during_contest: boolean;
};

export type ContestV9 = ContestV8 & {
    show_ranks_on_leaderboard: boolean;
};

export type ContestV10 = Omit<ContestV9, "elo_applied"> & {
    /** Whether the ratings of the organisation are up to date with this contest. */
    ratings_applied: boolean;
    /** The contest was moved after it had been rated, so it keeps the results it was rated with. */
    results_frozen: boolean;
};

export type Contest = ContestV10;

export type ContestWithPermissions = Contest & {
    registered: boolean;
    permissions: PermissionData;
};
