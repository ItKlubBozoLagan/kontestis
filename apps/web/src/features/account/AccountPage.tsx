import { DEFAULT_ELO } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useCurrentUser } from "@/api/auth";
import { organisationQueries, useCurrentOrganisationMembership } from "@/api/organisations";
import { SubmissionActivity } from "@/components/charts/SubmissionActivity";
import { ContestHistory } from "@/features/account/ContestHistory";
import { EloChart } from "@/features/account/EloChart";
import { useContestHistory } from "@/features/account/history";
import { OrganisationRatings } from "@/features/account/OrganisationRatings";
import { Preferences } from "@/features/account/Preferences";
import { ProfileHero } from "@/features/account/ProfileHero";
import { RankLadder } from "@/features/account/RankLadder";
import { SignInPanel } from "@/features/account/SignInPanel";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useOrganisationStore } from "@/stores/organisation";

const split = "grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]";

/**
 * The viewer's profile, read top to bottom as: who I am and how I stand (identity, rating, the
 * record behind it), where the rating has been and where it can go (history and the ladder of
 * ranks), what I actually did (contests with results, a year of submissions) and, last, the
 * account itself — sign-in, school identity and preferences. Ratings are per organisation, so
 * everything here is about the organisation the viewer is working in.
 */
export const AccountPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const organisationId = useOrganisationStore((state) => state.organisationId);
    const { data: organisations } = useQuery(organisationQueries.all());
    const { data: membership } = useCurrentOrganisationMembership();
    const { entries } = useContestHistory();

    usePageTitle(t("account.title"));

    const elo = membership?.elo ?? DEFAULT_ELO;

    return (
        <div className="animate-rise mx-auto flex w-full max-w-[1040px] flex-col gap-6">
            <ProfileHero
                user={user}
                organisation={organisations?.find((it) => it.id.toString() === organisationId)}
                membership={membership}
                elo={elo}
                entries={entries}
            />
            <div className={split}>
                <RankLadder elo={elo} className="lg:order-2" />
                <EloChart />
            </div>
            <div className={`${split} lg:items-start`}>
                <ContestHistory />
                <OrganisationRatings />
            </div>
            <SubmissionActivity />
            <div className={`${split} lg:items-start`}>
                <SignInPanel user={user} />
                <Preferences />
            </div>
        </div>
    );
};
