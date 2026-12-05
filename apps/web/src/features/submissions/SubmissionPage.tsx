import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Eye } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { contestQueries } from "@/api/contests";
import { problemQueries } from "@/api/problems";
import { submissionQueries } from "@/api/submissions";
import { RunDetails } from "@/features/arena/RunDetails";
import { problemPath, viewPath } from "@/features/management/problems/studioPaths";
import { useContestAccess } from "@/hooks/useContestAccess";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useUiStore } from "@/stores/ui";

const back = "text-muted-foreground hover:text-foreground flex w-fit items-center gap-1.5 text-sm";

/**
 * Standalone, linkable view of one submission (the arena shows the same details in a sheet).
 * Staff arrive here from the organiser workspace, so for them the way back leads there — to the
 * problem's submissions in the studio — and the page counts as part of the workspace.
 */
export const SubmissionPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { submissionId = "0" } = useParams();
    const { data: submission } = useSuspenseQuery(submissionQueries.detail(submissionId));
    const { data: problem } = useSuspenseQuery(problemQueries.detail(submission.problem_id));
    const { data: contest } = useSuspenseQuery(contestQueries.detail(problem.contest_id));
    const { canViewPrivate } = useContestAccess(contest);
    const setWorkspaceContestId = useUiStore((state) => state.setWorkspaceContestId);
    const contestKey = contest.id.toString();

    usePageTitle(t("submissions.title", { id: submission.id.toString() }));

    useEffect(() => {
        if (!canViewPrivate) return;

        setWorkspaceContestId(contestKey);

        return () => setWorkspaceContestId(null);
    }, [canViewPrivate, contestKey, setWorkspaceContestId]);

    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
            <h1 className="sr-only">{t("submissions.title", { id: submission.id.toString() })}</h1>
            <nav className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <Link
                    to={
                        canViewPrivate
                            ? viewPath(problemPath(contest.id, problem.id), "submissions")
                            : `/problem/${problem.id}`
                    }
                    className={back}
                >
                    <ArrowLeft className="size-4" />
                    {canViewPrivate
                        ? t("submissions.backToWorkspace", { problem: problem.title })
                        : problem.title}
                </Link>
                {canViewPrivate && (
                    <Link to={`/problem/${problem.id}`} className={back}>
                        <Eye className="size-4" />
                        {t("management.layout.openAsParticipant")}
                    </Link>
                )}
            </nav>
            <RunDetails
                submissionId={submissionId}
                onResubmit={(problemId) => navigate(`/problem/${problemId}`)}
            />
        </div>
    );
};
