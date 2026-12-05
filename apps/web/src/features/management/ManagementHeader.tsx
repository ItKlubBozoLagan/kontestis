import type { Contest } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import {
    ChevronLeft,
    ClipboardCheck,
    Eye,
    Flag,
    Gauge,
    GraduationCap,
    LayoutGrid,
    Lock,
    Megaphone,
    MessageCircleQuestion,
    Trophy,
    Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";

import { contestQueries } from "@/api/contests";
import { managementQueries } from "@/api/extra-management";
import { problemQueries } from "@/api/problems";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { reviewProgress } from "@/features/management/overview/stats";
import { isRanked } from "@/features/management/participants/roles";
import { needsReply } from "@/features/management/shared/questions";
import { useHotkeys } from "@/hooks/useHotkeys";
import {
    formatClock,
    type Timed,
    urgencyBar,
    urgencyText,
    useContestClock,
    useContestPhase,
} from "@/lib/clock";
import type { ContestPhase } from "@/lib/contest";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type SectionPath =
    | "overview"
    | "problems"
    | "announcements"
    | "questions"
    | "participants"
    | "results";

const sections: { path: SectionPath; icon: ComponentType<{ className?: string }> }[] = [
    { path: "overview", icon: Gauge },
    { path: "problems", icon: LayoutGrid },
    { path: "announcements", icon: Megaphone },
    { path: "questions", icon: MessageCircleQuestion },
    { path: "participants", icon: Users },
    { path: "results", icon: ClipboardCheck },
];

const HeaderClock = ({ contest }: { contest: Timed }) => {
    const { t } = useTranslation();
    const clock = useContestClock(contest);

    if (clock.phase === "finished")
        return (
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Flag className="size-3.5" />
                <span className="md:hidden">{t("phases.finished")}</span>
                <span className="hidden font-mono text-xs tabular-nums md:inline">
                    {t("contests.clock.endedAt", { time: formatDateTime(new Date(clock.end)) })}
                </span>
            </span>
        );

    return (
        <div className="flex items-baseline gap-2">
            <span className="eyebrow hidden sm:inline">{t(`contests.clock.${clock.phase}`)}</span>
            <span
                role="timer"
                className={cn(
                    "font-mono text-lg leading-none font-semibold tabular-nums",
                    urgencyText[clock.urgency],
                    clock.urgency === "critical" && "animate-breathe"
                )}
            >
                {formatClock(clock.remaining)}
            </span>
        </div>
    );
};

/** Hairline under the header that fills up as the contest elapses. */
const TimeLine = ({ contest }: { contest: Timed }) => {
    const { t } = useTranslation();
    const clock = useContestClock(contest);

    if (clock.phase !== "running") return null;

    return (
        <div
            role="progressbar"
            aria-label={t("contests.clock.elapsed")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clock.progress * 100)}
            className="absolute inset-x-0 -bottom-px h-0.5"
        >
            <div
                className={cn(
                    "h-full transition-[width] duration-1000 ease-linear",
                    urgencyBar[clock.urgency]
                )}
                style={{ width: `${Math.min(100, clock.progress * 100)}%` }}
            />
        </div>
    );
};

type Badge = {
    /** Something in this section needs the organiser: shown as a loud badge. */
    alert?: number;
    /** How much is in this section (or how far along it is): shown as a quiet number. */
    count?: number | string;
    /** What the badge says in words, for the tooltip and screen readers. */
    detail?: string;
};

const QUESTIONS_INTERVAL = 15_000;
const IDLE_INTERVAL = 60_000;

/**
 * What every section holds and what is waiting in it: questions without an answer (loud),
 * the number of problems and participants and, for an exam, how far the grading is (quiet).
 * Polled faster while the contest runs, because that is when the numbers move.
 */
const useSectionBadges = (
    contest: Contest,
    canViewQuestions: boolean,
    phase: ContestPhase
): Partial<Record<SectionPath, Badge>> => {
    const { t } = useTranslation();
    const running = phase === "running";
    const { data: threads } = useQuery({
        ...contestQueries.questions(contest.id),
        enabled: canViewQuestions,
        refetchInterval: running ? QUESTIONS_INTERVAL : IDLE_INTERVAL,
    });
    const { data: problems } = useQuery(problemQueries.byContest(contest.id));
    const { data: members } = useQuery(contestQueries.leaderboard(contest.id));
    // contestants as the participants page counts them (also those from outside the organisation)
    const { data: everyone } = useQuery(contestQueries.leaderboard(contest.id, true));
    const { data: finals } = useQuery({
        ...managementQueries.contestFinalSubmissions(contest.id),
        enabled: contest.exam,
        // participants keep choosing their final submissions until the end
        refetchInterval: running ? IDLE_INTERVAL : false,
    });

    const waiting = threads?.filter(needsReply).length ?? 0;
    const grading = finals && members ? reviewProgress(finals, members) : undefined;

    return {
        problems: { count: problems?.length },
        questions: {
            alert: waiting,
            detail: waiting > 0 ? t("management.layout.waiting", { count: waiting }) : undefined,
        },
        participants: { count: everyone?.filter(isRanked).length },
        results: grading?.finals
            ? {
                  count: `${grading.reviewed}/${grading.finals}`,
                  detail: t("management.layout.reviewed", {
                      reviewed: grading.reviewed,
                      count: grading.finals,
                  }),
              }
            : undefined,
    };
};

const SectionTab = ({
    to,
    active,
    icon: Icon,
    label,
    hotkey,
    badge: { alert, count, detail } = {},
}: {
    to: string;
    active: boolean;
    icon: ComponentType<{ className?: string }>;
    label: string;
    hotkey: string;
    badge?: Badge;
}) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                    "focus-visible:ring-ring relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2",
                    active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
            >
                <Icon className="size-4" />
                <span className={cn(!active && "hidden sm:inline")}>{label}</span>
                {alert ? (
                    <span
                        aria-label={detail}
                        className="bg-partial text-background flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold"
                    >
                        {alert}
                    </span>
                ) : (
                    count !== undefined && (
                        <span
                            aria-label={detail}
                            className="font-mono text-[11px] font-normal tabular-nums opacity-60"
                        >
                            {count}
                        </span>
                    )
                )}
            </Link>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
            {detail ?? label}
            <kbd className="kbd">{hotkey}</kbd>
        </TooltipContent>
    </Tooltip>
);

/**
 * The organiser's counterpart of the arena header: which contest this is and how it is doing
 * (phase dot, clock, elapsed-time hairline), every section one click or one digit away with
 * what is waiting in it, and the way over to the participant's side.
 */
export const ManagementHeader = ({
    contest,
    canViewQuestions,
}: {
    contest: Contest;
    canViewQuestions: boolean;
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const phase = useContestPhase(contest);
    const base = `/management/${contest.id}`;

    const badges = useSectionBadges(contest, canViewQuestions, phase);
    const visible = sections.filter((section) => section.path !== "results" || contest.exam);
    const current = visible.findIndex((section) => pathname.startsWith(`${base}/${section.path}`));

    const step = (delta: number) =>
        navigate(
            `${base}/${
                visible[(Math.max(current, 0) + delta + visible.length) % visible.length].path
            }`
        );

    useHotkeys({
        ...Object.fromEntries(
            visible.map((section, index) => [
                String(index + 1),
                () => navigate(`${base}/${section.path}`),
            ])
        ),
        "]": () => step(1),
        "[": () => step(-1),
        "g v": () => navigate(`/contest/${contest.id}`),
    });

    return (
        <header className="bg-card/50 relative shrink-0 border-b">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 lg:px-4">
                <div className="order-1 flex min-w-0 items-center gap-2">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Link
                                to="/management"
                                aria-label={t("management.layout.back")}
                                className="text-muted-foreground hover:bg-secondary/60 hover:text-foreground focus-visible:ring-ring -ml-1 flex size-7 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
                            >
                                <ChevronLeft className="size-4" />
                            </Link>
                        </TooltipTrigger>
                        <TooltipContent className="flex items-center gap-2">
                            {t("management.layout.back")}
                            <span className="flex gap-1">
                                <kbd className="kbd">G</kbd>
                                <kbd className="kbd">M</kbd>
                            </span>
                        </TooltipContent>
                    </Tooltip>
                    <span
                        role="img"
                        aria-label={t(`phases.${phase}`)}
                        className={cn(
                            "size-2 shrink-0 rounded-full",
                            phase === "running"
                                ? "bg-ok animate-breathe"
                                : phase === "upcoming"
                                ? "bg-partial"
                                : "bg-muted-foreground/40"
                        )}
                    />
                    <Link
                        to={`${base}/overview`}
                        className="max-w-[38vw] truncate font-semibold tracking-tight hover:underline xl:max-w-72 2xl:max-w-96"
                    >
                        {contest.name}
                    </Link>
                    {contest.exam && (
                        <GraduationCap
                            className="text-muted-foreground size-4 shrink-0"
                            aria-label={t("management.page.flags.exam")}
                        />
                    )}
                    {contest.official && (
                        <Trophy
                            className="text-gold size-3.5 shrink-0"
                            aria-label={t("management.page.flags.official")}
                        />
                    )}
                    {!contest.public && (
                        <Lock
                            className="text-muted-foreground size-3.5 shrink-0"
                            aria-label={t("management.page.flags.private")}
                        />
                    )}
                </div>

                <nav
                    aria-label={t("management.layout.sections")}
                    className="order-3 -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-1 overflow-x-auto px-3 py-0.5 xl:order-2 xl:mx-0 xl:w-auto xl:min-w-0 xl:flex-1 xl:px-1"
                >
                    {visible.map((section, index) => (
                        <SectionTab
                            key={section.path}
                            to={`${base}/${section.path}`}
                            active={index === current}
                            icon={section.icon}
                            label={t(`management.layout.tabs.${section.path}`)}
                            hotkey={String(index + 1)}
                            badge={badges[section.path]}
                        />
                    ))}
                </nav>

                <div className="order-2 ml-auto flex shrink-0 items-center gap-3 xl:order-3">
                    <HeaderClock contest={contest} />
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button variant="outline" size="sm" className="h-8" asChild>
                                <Link
                                    to={`/contest/${contest.id}`}
                                    aria-label={t("management.layout.openAsParticipant")}
                                >
                                    <Eye />
                                    <span className="hidden sm:inline">
                                        {t("management.layout.participantView")}
                                    </span>
                                </Link>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent className="flex items-center gap-2">
                            {t("management.layout.openAsParticipant")}
                            <span className="flex gap-1">
                                <kbd className="kbd">G</kbd>
                                <kbd className="kbd">V</kbd>
                            </span>
                        </TooltipContent>
                    </Tooltip>
                </div>
            </div>
            <TimeLine contest={contest} />
        </header>
    );
};
