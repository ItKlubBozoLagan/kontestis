import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useOrganisationStore } from "@/stores/organisation";

const KEEP = 8;

type RecentState = {
    /** Organisation ids, most recently worked in first. */
    ids: string[];
    touch: (organisationId: string) => void;
};

/**
 * The organisations somebody actually uses, newest first. With one organisation it changes
 * nothing; with sixty it is what lets the switcher and the picker put the right three on top.
 */
export const useRecentOrganisations = create<RecentState>()(
    persist(
        (set) => ({
            ids: [],
            touch: (organisationId) =>
                set((state) => ({
                    ids: [organisationId, ...state.ids.filter((it) => it !== organisationId)].slice(
                        0,
                        KEEP
                    ),
                })),
        }),
        { name: "@kontestis/web/recent-organisations" }
    )
);

// Every way into an organisation (switcher, picker, an `?org=` link, a join code) ends in the
// organisation store, so following that one store is enough.
const follow = (organisationId: string | null) => {
    if (organisationId) useRecentOrganisations.getState().touch(organisationId);
};

follow(useOrganisationStore.getState().organisationId);

useOrganisationStore.subscribe((state, previous) => {
    if (state.organisationId !== previous.organisationId) follow(state.organisationId);
});

/** Sorts by recency of use; organisations never opened here keep their given order. */
export const byRecency = <T extends { id: bigint }>(organisations: T[], recentIds: string[]) => {
    const order = new Map(recentIds.map((id, index) => [id, index]));
    const rank = (organisation: T) => order.get(organisation.id.toString()) ?? recentIds.length;

    return [...organisations].sort((a, b) => rank(a) - rank(b));
};
