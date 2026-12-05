import {
    type ContestMemberPermissionKeys,
    ContestMemberPermissions,
    type ContestMemberWithInfo,
} from "@kontestis/models";
import { hasPermission } from "permissio";

export type Role = "admin" | "staff" | "contestant";

/** Everything a member can be trusted with beyond taking part, most significant first. */
const DUTIES = [
    "EDIT",
    "VIEW_PRIVATE",
    "ANSWER_QUESTIONS",
    "VIEW_QUESTIONS",
    "CREATE_ANNOUNCEMENT",
    "ADD_USER",
    "REMOVE_USER",
    "EDIT_USER_PERMISSIONS",
] as const satisfies readonly ContestMemberPermissionKeys[];

export type Duty = (typeof DUTIES)[number];

type Permitted = Pick<ContestMemberWithInfo, "contest_permissions">;

const has = (member: Permitted, permission: ContestMemberPermissions) =>
    hasPermission(member.contest_permissions, permission);

/** What this member may do besides competing (empty for a plain contestant). */
export const dutiesOf = (member: Permitted): Duty[] =>
    DUTIES.filter((duty) => has(member, ContestMemberPermissions[duty]));

/**
 * A member's role as an organiser thinks of it: admins can do everything, staff were given at
 * least one duty, everyone else just takes part.
 */
export const roleOf = (member: Permitted): Role => {
    if (has(member, ContestMemberPermissions.ADMIN)) return "admin";

    return dutiesOf(member).length > 0 ? "staff" : "contestant";
};

/**
 * The leaderboard leaves out whoever can see private data. Staff without that permission (say,
 * someone who only answers questions) are still ranked like any contestant.
 */
export const isRanked = (member: Permitted) =>
    !has(member, ContestMemberPermissions.ADMIN) &&
    !has(member, ContestMemberPermissions.VIEW_PRIVATE);

/** Temporary accounts get a synthetic address under this domain when they are created. */
const TEMPORARY_DOMAIN = "temporary.kontestis.local";

/** A contest-locked login made for someone without an account of their own. */
export const isTemporary = (member: Pick<ContestMemberWithInfo, "email_domain">) =>
    member.email_domain.toLowerCase() === TEMPORARY_DOMAIN;
