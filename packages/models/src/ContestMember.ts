import type { PermissionData } from "permissio";

import { Snowflake } from "./Snowflake";

export type ContestMemberV1 = {
    id: Snowflake;
    user_id: Snowflake;
    contest_id: Snowflake;
    contest_permissions: PermissionData;
    score: Record<string, number>;
};

export type ContestMemberV2 = ContestMemberV1 & {
    exam_score: Record<string, number>;
};

export type ContestMember = ContestMemberV2;

export type ContestMemberWithInfo = ContestMember & {
    full_name: string;
    email_domain: string;
    edu_mail_domain?: string;
    elo: number;
    /** Time of the member's latest submission made while the contest was running. */
    last_submission_at?: Date;
};
