import { type Contest, ContestMemberPermissions } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { contestQueries } from "@/api/contests";
import { AnnouncementComposer } from "@/features/management/overview/AnnouncementComposer";
import { FoldedSettings } from "@/features/management/overview/ContestSettings";
import { Leaders } from "@/features/management/overview/Leaders";
import { ProblemPulse } from "@/features/management/overview/ProblemPulse";
import { QuestionQueue } from "@/features/management/overview/QuestionQueue";
import { ReadinessAlert } from "@/features/management/overview/ReadinessChecklist";
import { StandingsBoard } from "@/features/management/overview/StandingsBoard";
import { tallyProblems } from "@/features/management/overview/stats";
import { SubmissionFeed } from "@/features/management/overview/SubmissionFeed";
import { useContestSubmissions } from "@/features/management/overview/useContestSubmissions";
import { useOverviewData } from "@/features/management/overview/useOverviewData";
import { Vitals } from "@/features/management/overview/Vitals";
import { useContestAccess } from "@/hooks/useContestAccess";

const QUESTIONS_INTERVAL = 15_000;

/**
 * A running contest on one screen, built to be left open on a second monitor or a projector:
 * the vital signs on top, then three columns — what needs the jury (questions to answer, the
 * announcement box), what the judge is seeing (the submission feed) and how the field is doing
 * (every problem's pulse, the leaders). Everything refreshes by itself; nothing here needs a
 * click to stay current. The full standings and the rarely needed settings follow below.
 */
export const ControlRoom = ({ contest }: { contest: Contest }) => {
    const { members, problems, rows, maxScore } = useOverviewData(contest, true);
    const { can } = useContestAccess(contest);
    const canViewQuestions = can(ContestMemberPermissions.VIEW_QUESTIONS);
    const { data: threads } = useQuery({
        ...contestQueries.questions(contest.id),
        enabled: canViewQuestions,
        refetchInterval: QUESTIONS_INTERVAL,
    });
    const submissions = useContestSubmissions(problems, true);

    const tallies = useMemo(
        () => tallyProblems(problems, members, submissions.all),
        [problems, members, submissions.all]
    );

    return (
        <div className="animate-rise flex flex-col gap-4 lg:gap-5">
            <ReadinessAlert contest={contest} />
            <Vitals
                contest={contest}
                members={members}
                submissions={submissions.all}
                pending={submissions.isPending}
                threads={threads}
                canViewQuestions={canViewQuestions}
            />
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
                <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
                    {canViewQuestions && <QuestionQueue contestId={contest.id} threads={threads} />}
                    <AnnouncementComposer contestId={contest.id} />
                </div>
                {/* below the other two until there is room for a third column */}
                <SubmissionFeed
                    submissions={submissions.all}
                    pending={submissions.isPending}
                    className="order-last min-w-0 lg:col-span-2 xl:order-none xl:col-span-1 xl:min-h-[30rem]"
                />
                <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
                    <ProblemPulse
                        contestId={contest.id}
                        tallies={tallies}
                        participants={members.length}
                        pending={submissions.isPending}
                        exam={contest.exam}
                    />
                    <Leaders rows={rows} problems={problems} maxScore={maxScore} />
                </div>
            </div>
            <StandingsBoard
                contestId={contest.id}
                rows={rows}
                tallies={tallies}
                maxScore={maxScore}
            />
            <FoldedSettings contest={contest} />
        </div>
    );
};
