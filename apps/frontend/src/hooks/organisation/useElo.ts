import { OrganisationMember, Snowflake } from "@kontestis/models";
import { useCallback } from "react";
import { useQuery } from "react-query";

import { http, QueryHandler, wrapAxios } from "../../api/http";
import { useAuthStore } from "../../state/auth";
import { useOrganisationStore } from "../../state/organisation";

export const useOrganisationMemberElo: QueryHandler<number | null, Snowflake> = (
    memberId,
    options
) => {
    const { organisationId } = useOrganisationStore();

    const queryFunction = useCallback(
        () =>
            wrapAxios<OrganisationMember>(
                http.get(`/organisation/${organisationId}/member/${memberId}`)
            ).then((data) => (data.rated_contests > 0 ? data.elo : null)),
        [organisationId]
    );

    return useQuery({
        queryKey: ["organisation", organisationId, "member", memberId, "elo"],
        queryFn: queryFunction,
        ...options,
    });
};

/** Null before the first rated contest, undefined while loading. */
export const useElo = () => {
    const { user } = useAuthStore();

    const { data: elo } = useOrganisationMemberElo(user.id);

    return elo;
};
