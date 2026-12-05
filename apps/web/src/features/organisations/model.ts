import {
    AdminPermissions,
    type FullUser,
    hasAdminPermission,
    type Organisation,
    type OrganisationMember,
    OrganisationPermissionNames,
    OrganisationPermissions,
} from "@kontestis/models";
import { hasPermission, type PermissionData } from "permissio";

/** The public organisation everybody is in. It has no owner and cannot be managed. */
export const DEFAULT_ORGANISATION_ID = 1n;

/** Same rule as the legacy organisation table: who gets the "manage" shortcut. */
export const canManageOrganisation = (
    organisation: Organisation,
    user: FullUser,
    memberships: OrganisationMember[]
) =>
    organisation.id !== DEFAULT_ORGANISATION_ID &&
    (organisation.owner === user.id ||
        hasAdminPermission(user.permissions, AdminPermissions.EDIT_ORGANISATIONS) ||
        memberships.some(
            (member) =>
                member.organisation_id === organisation.id &&
                (hasPermission(member.permissions, OrganisationPermissions.VIEW_USER) ||
                    hasPermission(member.permissions, OrganisationPermissions.ADMIN))
        ));

/** Names of the organisation permissions a bitset grants, in bit order. */
export const grantedPermissions = (permissions: PermissionData) =>
    OrganisationPermissionNames.filter((name) =>
        hasPermission(permissions, OrganisationPermissions[name])
    );

export type MemberRole = "owner" | "admin" | "staff" | "member";

/**
 * A bitset boiled down to the one word people use for it: the owner, an admin (everything), staff
 * (some rights beyond looking around) or a plain member.
 */
export const memberRole = (
    member: Pick<OrganisationMember, "user_id" | "permissions">,
    organisation: Pick<Organisation, "owner">
): MemberRole => {
    if (member.user_id === organisation.owner) return "owner";

    if (hasPermission(member.permissions, OrganisationPermissions.ADMIN)) return "admin";

    return grantedPermissions(member.permissions).some((name) => name !== "VIEW")
        ? "staff"
        : "member";
};

/** Lower-cased and stripped of diacritics, so "sokic" finds "Sokić". */
const fold = (text: string) =>
    text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replaceAll("đ", "d");

/** Every typed word has to appear somewhere in the text. */
export const matchesSearch = (text: string, search: string) => {
    const haystack = fold(text);

    return fold(search)
        .split(/\s+/)
        .every((word) => haystack.includes(word));
};

/** Up to two letters standing for a name: "STEM Games 2025" → "SG", "Kontestis" → "K". */
export const monogram = (name: string) =>
    name
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => [...word][0])
        .join("")
        .toUpperCase();

/** Where picking an organisation leads: `to` with the organisation pinned in the address. */
export const organisationHref = (organisationId: bigint | string, to = "/") => {
    // only ever an in-app path; anything else falls back to home
    const path = to.startsWith("/") && !to.startsWith("//") ? to : "/";
    const url = new URL(path, window.location.origin);

    url.searchParams.set("org", organisationId.toString());

    return url.pathname + url.search + url.hash;
};
