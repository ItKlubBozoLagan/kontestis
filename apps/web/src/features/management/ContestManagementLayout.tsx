import { ContestMemberPermissions } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation } from "react-router";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { organisationQueries } from "@/api/organisations";
import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { ManagementHeader } from "@/features/management/ManagementHeader";
import { useManagedContest } from "@/features/management/useManagedContest";
import { usePageTitle } from "@/hooks/usePageTitle";
import { canInContest } from "@/lib/permissions";
import { useUiStore } from "@/stores/ui";

/**
 * The centred column every section page sits in: block flow, a gap between its sections, and at
 * least as tall as the pane so a page may stretch (`flex-1`) to fill it.
 */
const SECTIONS = [
    "overview",
    "problems",
    "announcements",
    "questions",
    "participants",
    "results",
] as const;

type Section = (typeof SECTIONS)[number];

const frame =
    "mx-auto flex min-h-full w-full max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8";

/**
 * The organiser's workspace for one contest ("mission control"): a persistent header with the
 * sections, the clock and what is waiting, above one scrolling area that frames the section
 * pages. It is the staff side of the contest arena and, like it, owns the whole content area.
 */
export const ContestManagementLayout = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const contest = useManagedContest();
    const { pathname } = useLocation();
    const scroller = useRef<HTMLDivElement>(null);

    const setWorkspaceContestId = useUiStore((state) => state.setWorkspaceContestId);
    const contestKey = contest.id.toString();
    // "/management/<id>/<section>/…": which of the header's sections is on screen
    const segment = pathname.split("/")[3] as Section | undefined;
    const section = segment && SECTIONS.includes(segment) ? segment : "overview";
    const sectionName = t(`management.layout.tabs.${section}`);

    usePageTitle(`${sectionName} · ${contest.name}`);

    // lets the command palette offer this contest's sections and open its problems in the studio
    useEffect(() => {
        setWorkspaceContestId(contestKey);

        return () => setWorkspaceContestId(null);
    }, [contestKey, setWorkspaceContestId]);

    const { data: member } = useSuspenseQuery(contestQueries.member(contest.id, user.id));
    const { data: memberships } = useSuspenseQuery(organisationQueries.selfMemberships());

    const organisationPermissions = memberships.find(
        (it) => it.organisation_id === contest.organisation_id
    )?.permissions;

    const can = (permission: ContestMemberPermissions) =>
        canInContest(user, member.contest_permissions, organisationPermissions, permission);

    // this pane scrolls, not the shell's <main>, so a new section has to be scrolled up here
    useEffect(() => {
        scroller.current?.scrollTo({ top: 0 });
    }, [pathname]);

    if (!can(ContestMemberPermissions.VIEW_PRIVATE))
        return (
            <EmptyState
                icon={ShieldAlert}
                title={t("management.layout.forbidden")}
                description={t("management.layout.forbiddenHint")}
                className="flex-1 px-4"
                action={
                    <Button variant="outline" size="sm" className="mt-2" asChild>
                        <Link to="/management">
                            <ArrowLeft />
                            {t("management.layout.back")}
                        </Link>
                    </Button>
                }
            />
        );

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <ManagementHeader
                contest={contest}
                canViewQuestions={can(ContestMemberPermissions.VIEW_QUESTIONS)}
            />
            <div
                ref={scroller}
                className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto short:overflow-x-clip short:overflow-y-visible"
            >
                <div className={frame}>
                    {/* the problem board brings its own visible heading */}
                    {!pathname.endsWith("/problems") && (
                        <h1 className="sr-only">
                            {sectionName} · {contest.name}
                        </h1>
                    )}
                    <AsyncBoundary>
                        <Outlet />
                    </AsyncBoundary>
                </div>
            </div>
        </div>
    );
};
