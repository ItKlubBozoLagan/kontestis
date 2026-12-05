import {
    ChartNoAxesColumn,
    Check,
    Flag,
    GraduationCap,
    Inbox,
    LayoutGrid,
    Settings2,
    Trophy,
    X,
} from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Arena } from "@/features/arena/context";
import { problemLetter, problemStatus, scoreRatio } from "@/features/arena/model";
import { useInbox } from "@/features/arena/useInbox";
import { useHotkeys } from "@/hooks/useHotkeys";
import { formatClock, type Timed, urgencyBar, urgencyText, useContestClock } from "@/lib/clock";
import { cn } from "@/lib/utils";

const tileTone = {
    unattempted: "bg-background text-muted-foreground hover:text-foreground hover:border-input",
    zero: "border-bad/30 bg-bad/10 text-bad",
    partial: "border-partial/35 bg-partial/10 text-partial",
    full: "border-ok/35 bg-ok/12 text-ok",
    chosen: "border-primary/40 bg-primary/12 text-primary",
};

const ArenaClock = ({ contest }: { contest: Timed }) => {
    const { t } = useTranslation();
    const clock = useContestClock(contest);

    if (clock.phase === "finished")
        return (
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Flag className="size-3.5" />
                {t("arena.clock.finished")}
            </span>
        );

    return (
        <div className="flex items-baseline gap-2">
            <span className="eyebrow sr-only sm:not-sr-only">
                {t(clock.phase === "running" ? "arena.clock.left" : "arena.clock.startsIn")}
            </span>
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
            aria-label={t("arena.clock.elapsed")}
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

const Tab = ({
    to,
    active,
    icon: Icon,
    label,
    badge,
}: {
    to: string;
    active: boolean;
    icon: ComponentType<{ className?: string }>;
    label: string;
    badge?: number;
}) => (
    <Link
        to={to}
        aria-label={badge ? `${label} (${badge})` : label}
        aria-current={active ? "page" : undefined}
        className={cn(
            "focus-visible:ring-ring relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2",
            active
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
        )}
    >
        <Icon className="size-4" />
        <span className="hidden sm:inline">{label}</span>
        {!!badge && (
            <span
                aria-hidden
                className="bg-partial flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold text-white dark:text-black"
            >
                {badge}
            </span>
        )}
    </Link>
);

/**
 * The arena's fixed header: where am I (contest), where can I go (briefing, each problem with
 * its live status, standings, inbox) and how long do I have. One row on wide screens.
 */
export const ArenaHeader = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { problemId } = useParams();
    const { contest, problems, scores, finals, access, phase } = arena;
    const inbox = useInbox(arena);
    const base = `/contest/${contest.id}`;
    const currentIndex = problems.findIndex((problem) => problem.id.toString() === problemId);

    const step = (delta: number) => {
        if (problems.length === 0) return;

        const next =
            currentIndex === -1
                ? delta > 0
                    ? 0
                    : problems.length - 1
                : (currentIndex + delta + problems.length) % problems.length;

        navigate(`/problem/${problems[next].id}`);
    };

    useHotkeys({
        "]": () => step(1),
        "[": () => step(-1),
        "g o": () => navigate(base),
        "g s": () => navigate(`${base}/standings`),
        "g i": () => navigate(`${base}/inbox`),
    });

    const showStandings = !contest.exam || access.canViewPrivate;

    return (
        <header className="bg-card/50 relative shrink-0 border-b">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 lg:px-4">
                <div className="order-1 flex min-w-0 items-center gap-2">
                    <span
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
                        to={base}
                        className="max-w-[42vw] truncate font-semibold tracking-tight hover:underline xl:max-w-64"
                    >
                        {contest.name}
                    </Link>
                    {contest.exam && (
                        <GraduationCap
                            className="text-muted-foreground size-4 shrink-0"
                            aria-label={t("contests.view.exam")}
                        />
                    )}
                    {contest.official && (
                        <Trophy
                            className="text-gold size-3.5 shrink-0"
                            aria-label={t("contests.view.official")}
                        />
                    )}
                </div>

                <nav
                    aria-label={contest.name}
                    className="order-3 -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-1 overflow-x-auto px-3 py-1.5 xl:order-2 xl:mx-0 xl:w-auto xl:min-w-0 xl:flex-1 xl:px-1"
                >
                    <Tab
                        to={base}
                        active={pathname === base}
                        icon={LayoutGrid}
                        label={t("arena.tabs.overview")}
                    />
                    {problems.length > 0 && <span className="bg-border mx-1 h-5 w-px shrink-0" />}
                    {problems.map((problem, index) => {
                        const key = problem.id.toString();
                        const active = key === problemId;
                        const score = scores[key];
                        const tone = contest.exam
                            ? finals.has(key)
                                ? "chosen"
                                : "unattempted"
                            : problemStatus(score, problem.score);

                        return (
                            <Tooltip key={key}>
                                <TooltipTrigger asChild>
                                    <Link
                                        to={`/problem/${key}`}
                                        aria-label={t("arena.tile", {
                                            letter: problemLetter(index),
                                            title: problem.title,
                                            score: score ?? 0,
                                            max: problem.score,
                                            status: t(`arena.status.${tone}`),
                                        })}
                                        aria-current={active ? "page" : undefined}
                                        className={cn(
                                            "focus-visible:ring-ring focus-visible:ring-offset-background relative flex h-8 min-w-8 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-lg border px-2 font-mono text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                                            tileTone[tone],
                                            active && "ring-primary ring-2 ring-offset-0"
                                        )}
                                    >
                                        {problemLetter(index)}
                                        {active && (
                                            <span className="text-foreground hidden max-w-40 truncate pr-1 font-sans font-medium md:inline">
                                                {problem.title}
                                            </span>
                                        )}
                                        {(tone === "full" || tone === "chosen") && (
                                            <Check
                                                aria-hidden
                                                className="absolute top-px right-px size-2.5"
                                            />
                                        )}
                                        {tone === "zero" && (
                                            <X
                                                aria-hidden
                                                className="absolute top-px right-px size-2.5"
                                            />
                                        )}
                                        {tone === "partial" && (
                                            <span
                                                className="bg-partial absolute bottom-0 left-0 h-[3px]"
                                                style={{
                                                    width: `${
                                                        scoreRatio(score, problem.score) * 100
                                                    }%`,
                                                }}
                                            />
                                        )}
                                    </Link>
                                </TooltipTrigger>
                                <TooltipContent className="flex items-center gap-2">
                                    {problem.title}
                                    <span className="font-mono opacity-70">
                                        {score ?? "–"}/{problem.score}
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                        );
                    })}
                    <span className="bg-border mx-1 h-5 w-px shrink-0" />
                    {showStandings && (
                        <Tab
                            to={`${base}/standings`}
                            active={pathname === `${base}/standings`}
                            icon={ChartNoAxesColumn}
                            label={t("arena.tabs.standings")}
                        />
                    )}
                    <Tab
                        to={`${base}/inbox`}
                        active={
                            pathname.startsWith(`${base}/inbox`) || pathname.includes("/thread/")
                        }
                        icon={Inbox}
                        label={t("arena.tabs.inbox")}
                        badge={phase === "running" ? inbox.unread : undefined}
                    />
                </nav>

                <div className="order-2 ml-auto flex shrink-0 items-center gap-3 xl:order-3">
                    {arena.max > 0 && access.isRegistered && !contest.exam && (
                        <span className="hidden items-baseline gap-1 font-mono text-sm tabular-nums sm:flex">
                            <span className="font-semibold">{arena.total}</span>
                            <span className="text-muted-foreground">/ {arena.max}</span>
                        </span>
                    )}
                    <ArenaClock contest={contest} />
                    {access.canViewPrivate && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="size-8" asChild>
                                    <Link
                                        to={`/management/${contest.id}`}
                                        aria-label={t("contests.view.manage")}
                                    >
                                        <Settings2 />
                                    </Link>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t("contests.view.manage")}</TooltipContent>
                        </Tooltip>
                    )}
                </div>
            </div>
            <TimeLine contest={contest} />
        </header>
    );
};
