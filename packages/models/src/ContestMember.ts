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
    /**
     * Absent for unrated members, and for contestants when the contest doesn't show ranks on its
     * leaderboard.
     */
    elo?: number;
    /**
     * Per problem, the time of the earliest submission that reached the member's best score while
     * the contest was running. Problems without a score above 0 are absent. Only the leaderboard
     * endpoint sets this.
     */
    best_submission_at?: Record<string, Date>;
    /** When the member reached their current total: the latest entry of `best_submission_at`. */
    score_reached_at?: Date;
};
