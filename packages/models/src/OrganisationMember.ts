import { PermissionData } from "permissio";

import { Snowflake } from "./Snowflake";

export type OrganisationMemberV1 = {
    id: Snowflake;
    user_id: Snowflake;
    organisation_id: Snowflake;
};

export type OrganisationMemberV2 = OrganisationMemberV1 & {
    elo: number;
};

export type OrganisationMemberV3 = OrganisationMemberV2 & {
    permissions: PermissionData;
};

export type OrganisationMemberV4 = OrganisationMemberV3 & {
    /** How many contests `elo` is based on. With none, the member is unrated. */
    rated_contests: number;
};

export type OrganisationMember = OrganisationMemberV4;

export type OrganisationMemberWithInfo = OrganisationMember & {
    email_domain: string;
    full_name: string;
};
