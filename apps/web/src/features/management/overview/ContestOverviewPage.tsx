import { ControlRoom } from "@/features/management/overview/ControlRoom";
import { FinishedOverview } from "@/features/management/overview/FinishedOverview";
import { UpcomingOverview } from "@/features/management/overview/UpcomingOverview";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestPhase } from "@/lib/clock";

/**
 * The organiser's overview, which is a different page in each phase of a contest because the
 * organiser's job is: a launch pad before the start, a control room while it runs and a report
 * once it is over. It switches by itself at the start and at the end.
 */
export const ContestOverviewPage = () => {
    const contest = useManagedContest();
    const phase = useContestPhase(contest);

    if (phase === "upcoming") return <UpcomingOverview contest={contest} />;

    if (phase === "running") return <ControlRoom contest={contest} />;

    return <FinishedOverview contest={contest} />;
};
