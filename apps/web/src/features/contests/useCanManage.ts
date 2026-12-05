import { ContestMemberPermissions, type ContestWithPermissions } from "@kontestis/models";

import { useCurrentUser } from "@/api/auth";
import { useCurrentOrganisationMembership } from "@/api/organisations";
import { canInContest } from "@/lib/permissions";

/**
 * Whether the viewer organises a contest from a list (site, organisation or contest permission).
 * Organisers are shown the way into the workspace instead of being asked to register.
 */
export const useCanManage = () => {
    const user = useCurrentUser();
    const { data: membership } = useCurrentOrganisationMembership();

    return (contest: Pick<ContestWithPermissions, "permissions">) =>
        canInContest(
            user,
            contest.permissions,
            membership?.permissions,
            ContestMemberPermissions.VIEW_PRIVATE
        );
};
