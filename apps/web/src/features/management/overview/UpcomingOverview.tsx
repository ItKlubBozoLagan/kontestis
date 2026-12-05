import { type Contest, ContestMemberPermissions } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { contestQueries } from "@/api/contests";
import { Ring } from "@/components/common/Ring";
import { Button } from "@/components/ui/button";
import type { StandingRow } from "@/features/arena/standings";
import { AnnouncementComposer } from "@/features/management/overview/AnnouncementComposer";
import {
    CloneContest,
    InviteCode,
    SettingsForm,
} from "@/features/management/overview/ContestSettings";
import { QuestionQueue } from "@/features/management/overview/QuestionQueue";
import {
    LaunchChecklist,
    type Readiness,
    readinessColor,
    useReadiness,
    useReadinessLabel,
} from "@/features/management/overview/ReadinessChecklist";
import { useOverviewData } from "@/features/management/overview/useOverviewData";
import { PhaseClock, Vital, vitalNumber, VitalStrip } from "@/features/management/overview/Vitals";
import { useContestAccess } from "@/hooks/useContestAccess";
import { rankFromElo } from "@/lib/rank";

const SHOWN_REGISTERED = 6;

const ReadinessVital = ({ summary }: { summary: Readiness["summary"] }) => {
    const { t } = useTranslation();
    const label = useReadinessLabel(summary);

    return (
        <Vital label={t("management.overview.launch.readiness")} hint={label} className="border-r">
            <Ring
                ratio={summary.total > 0 ? summary.passed / summary.total : 0}
                size={44}
                stroke={5}
                color={readinessColor[summary.status]}
                className="hidden sm:inline-flex"
            />
            <span className={vitalNumber} style={{ color: readinessColor[summary.status] }}>
                {summary.passed}
                <span className="text-muted-foreground text-base font-normal">
                    {" / "}
                    {summary.total}
                </span>
            </span>
        </Vital>
    );
};

/** Who is in so far: the first few names and the way to everyone (and to adding more). */
const Registered = ({ contestId, rows }: { contestId: bigint; rows: StandingRow[] }) => {
    const { t } = useTranslation();
    const to = `/management/${contestId}/participants`;
    const hidden = rows.length - SHOWN_REGISTERED;

    return (
        <section className="panel flex flex-col overflow-hidden">
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1">
                <h2 className="eyebrow">
                    {t("management.overview.launch.registered")}
                    <span className="ml-1.5 opacity-70">{rows.length}</span>
                </h2>
                <Link
                    to={to}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-0.5 text-xs"
                >
                    {t("management.layout.tabs.participants")}
                    <ChevronRight className="size-3.5" />
                </Link>
            </header>
            {rows.length === 0 ? (
                <div className="flex flex-col items-start gap-2.5 px-4 pt-1.5 pb-4">
                    <p className="text-muted-foreground text-sm">
                        {t("management.overview.launch.nobody")}
                    </p>
                    <Button variant="outline" size="sm" asChild>
                        <Link to={to}>
                            <UserPlus />
                            {t("management.overview.launch.addPeople")}
                        </Link>
                    </Button>
                </div>
            ) : (
                <ul className="flex flex-col px-2 pb-2">
                    {rows.slice(0, SHOWN_REGISTERED).map((row) => (
                        <li
                            key={row.id.toString()}
                            className="flex items-center gap-2.5 px-2 py-1.5 text-sm"
                        >
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ background: rankFromElo(row.elo).color }}
                                title={`${t(`ranks.${rankFromElo(row.elo).name}`)} · ${row.elo}`}
                            />
                            <span className="min-w-0 flex-1 truncate">{row.full_name}</span>
                            <span className="text-muted-foreground max-w-32 shrink-0 truncate text-xs">
                                {row.edu_mail_domain ?? row.email_domain}
                            </span>
                        </li>
                    ))}
                    {hidden > 0 && (
                        <li>
                            <Link
                                to={to}
                                className="text-muted-foreground hover:text-foreground block px-2 py-1.5 text-xs"
                            >
                                {t("management.overview.launch.more", { count: hidden })}
                            </Link>
                        </li>
                    )}
                </ul>
            )}
        </section>
    );
};

/**
 * Before the start the overview is a launch pad: the countdown, one number for "are we ready"
 * and the checklist behind it, next to what an organiser hands out and watches while waiting —
 * the invite code and who has registered. The contest's settings stay open under the checklist,
 * because this is when they are still being changed.
 */
export const UpcomingOverview = ({ contest }: { contest: Contest }) => {
    const { t } = useTranslation();
    const { members, problems, rows, maxScore } = useOverviewData(contest);
    const readiness = useReadiness(contest);
    const { can } = useContestAccess(contest);
    const canViewQuestions = can(ContestMemberPermissions.VIEW_QUESTIONS);
    const { data: threads } = useQuery({
        ...contestQueries.questions(contest.id),
        enabled: canViewQuestions,
    });

    return (
        <div className="animate-rise flex flex-col gap-4 lg:gap-5">
            <VitalStrip>
                <PhaseClock contest={contest} />
                <ReadinessVital summary={readiness.summary} />
                <Vital
                    label={t("management.overview.launch.registered")}
                    hint={t(
                        contest.public
                            ? "management.overview.launch.open"
                            : "management.overview.launch.inviteOnly"
                    )}
                    className="border-r"
                >
                    <span className={vitalNumber}>{members.length}</span>
                </Vital>
                <Vital
                    label={t(
                        contest.exam ? "contests.view.examProblems" : "contests.view.problems"
                    )}
                    hint={t("management.overview.launch.points", { count: maxScore })}
                >
                    <span className={vitalNumber}>{problems.length}</span>
                </Vital>
            </VitalStrip>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
                {/* on a phone the column dissolves, so the form drops below the aside */}
                <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
                    <LaunchChecklist readiness={readiness} className="min-w-0" />
                    <SettingsForm contest={contest} className="order-last min-w-0 lg:order-none" />
                </div>
                <aside className="flex min-w-0 flex-col gap-4 lg:gap-5">
                    <InviteCode contest={contest} />
                    <Registered contestId={contest.id} rows={rows} />
                    {/* nobody can ask before the start, but a thread can be left from a rerun */}
                    {!!threads?.length && (
                        <QuestionQueue contestId={contest.id} threads={threads} />
                    )}
                    <AnnouncementComposer contestId={contest.id} />
                    <CloneContest contestId={contest.id} />
                </aside>
            </div>
        </div>
    );
};
