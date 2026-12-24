import { Check, Clock3, Medal } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
    problemLetter,
    type ProblemStatus,
    problemStatus,
    statusText,
} from "@/features/arena/model";
import { toneFill, toneSoft, toneText } from "@/features/arena/verdict";
import { useNow } from "@/hooks/useNow";
import { formatClock } from "@/lib/clock";
import { cn } from "@/lib/utils";

type Cell = "ok" | "partial" | "muted";

type Run = {
    verdict: "time_limit_exceeded" | "accepted";
    tone: "partial" | "ok";
    score: number;
    clusters: { cells: Cell[]; score: number; max: number }[];
};

const cells = (ok: number, slow = 0, skipped = 0): Cell[] => [
    ...Array.from<Cell>({ length: ok }).fill("ok"),
    ...Array.from<Cell>({ length: slow }).fill("partial"),
    ...Array.from<Cell>({ length: skipped }).fill("muted"),
];

/** The story the demo tells: a first attempt that is too slow, then the fix that passes. */
const RUNS: Run[] = [
    {
        verdict: "time_limit_exceeded",
        tone: "partial",
        score: 40,
        clusters: [
            { cells: cells(6), score: 15, max: 15 },
            { cells: cells(8), score: 25, max: 25 },
            { cells: cells(3, 2, 5), score: 0, max: 30 },
            { cells: cells(1, 1, 8), score: 0, max: 30 },
        ],
    },
    {
        verdict: "accepted",
        tone: "ok",
        score: 100,
        clusters: [
            { cells: cells(6), score: 15, max: 15 },
            { cells: cells(8), score: 25, max: 25 },
            { cells: cells(10), score: 30, max: 30 },
            { cells: cells(10), score: 30, max: 30 },
        ],
    },
];

// judging the first run, its result, judging the second run, its result
const STEP_MS = [1700, 4200, 1700, 6500];
const LAST_STEP = STEP_MS.length - 1;
const SUBMITTED_PROBLEM = 2;
const ROW_HEIGHT = 28;
const CONTEST_MS = 3 * 60 * 60_000;

/** Points per problem, in problem order; `undefined` is a problem without a submission. */
type Scores = (number | undefined)[];

/** The other contestants. */
const FIELD: { width: string; scores: Scores }[] = [
    { width: "w-12", scores: [100, 100, 100, 60, 40, undefined] },
    { width: "w-9", scores: [100, 100, 40, 30, 0, undefined] },
    { width: "w-14", scores: [100, 60, 60, undefined, undefined, undefined] },
    { width: "w-10", scores: [100, 100, 0, undefined, undefined, undefined] },
];

const tileTone: Record<ProblemStatus, string> = {
    unattempted: "bg-background text-muted-foreground",
    zero: "border-bad/30 bg-bad/10 text-bad",
    partial: "border-partial/35 bg-partial/10 text-partial",
    full: "border-ok/35 bg-ok/12 text-ok",
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Walks through the scripted steps in a loop; with reduced motion it rests on the last one. */
const useDemoStep = () => {
    const [step, setStep] = useState(() => (reducedMotion() ? LAST_STEP : 0));

    useEffect(() => {
        if (reducedMotion()) return;

        const timeout = setTimeout(
            () => setStep((current) => (current + 1) % STEP_MS.length),
            STEP_MS[step]
        );

        return () => clearTimeout(timeout);
    }, [step]);

    return step;
};

/** A clock that really ticks: the time left in an endlessly repeating three-hour round. */
const DemoClock = () => {
    const now = useNow();
    const remaining = CONTEST_MS - (now % CONTEST_MS);

    return (
        <>
            <span className="font-mono text-base leading-none font-semibold tabular-nums">
                {formatClock(remaining)}
            </span>
            <span className="absolute inset-x-0 -bottom-px h-0.5">
                <span
                    className="bg-primary block h-full"
                    style={{ width: `${(1 - remaining / CONTEST_MS) * 100}%` }}
                />
            </span>
        </>
    );
};

const Submission = ({ run, judging }: { run: Run; judging: boolean }) => {
    const { t } = useTranslation();
    const Icon = run.tone === "ok" ? Check : Clock3;
    let cell = 0;

    if (judging)
        return (
            <div className="bg-background/60 relative overflow-hidden rounded-lg border">
                <div className="flex items-center gap-2.5 px-3 py-2">
                    <span
                        className={cn(
                            "flex size-6 items-center justify-center rounded-md border",
                            toneSoft.pending
                        )}
                    >
                        <span className="bg-pending animate-breathe size-1.5 rounded-full" />
                    </span>
                    <span className="flex-1 text-sm font-medium">{t("verdicts.pending")}</span>
                    <span className="text-muted-foreground text-xs">
                        {t("programmingLanguages.cpp")}
                    </span>
                </div>
                <div className="scanline h-0.5 w-full" />
            </div>
        );

    return (
        <div
            className={cn(
                "bg-background/60 overflow-hidden rounded-lg border",
                run.tone === "ok" && "ring-ok/60 ring-2"
            )}
        >
            <div className="flex items-center gap-2.5 px-3 py-2">
                <span
                    className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-md border",
                        toneSoft[run.tone]
                    )}
                >
                    <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {t(`verdicts.${run.verdict}`)}
                </span>
                <span
                    className={cn(
                        "font-mono text-sm font-semibold tabular-nums",
                        toneText[run.tone]
                    )}
                >
                    {run.score}
                    <span className="text-muted-foreground font-normal">/100</span>
                </span>
            </div>
            <ol className="flex flex-col gap-1 border-t px-3 py-2.5">
                {run.clusters.map((cluster, index) => (
                    <li key={index} className="flex items-center gap-2">
                        <span className="text-muted-foreground w-3 shrink-0 text-right font-mono text-[11px]">
                            {index + 1}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-wrap gap-[3px]">
                            {cluster.cells.map((tone, position) => (
                                <span
                                    key={position}
                                    className={cn(
                                        "animate-pop size-3 rounded-[3px]",
                                        toneFill[tone]
                                    )}
                                    style={{ animationDelay: `${cell++ * 22}ms` }}
                                />
                            ))}
                        </span>
                        <span
                            className={cn(
                                "shrink-0 font-mono text-[11px] tabular-nums",
                                cluster.score > 0 ? "text-ok" : "text-muted-foreground"
                            )}
                        >
                            {cluster.score}
                            <span className="text-muted-foreground">/{cluster.max}</span>
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
};

const placeTone = ["text-gold", "text-silver", "text-bronze"];

const columns = {
    gridTemplateColumns: "38px minmax(60px, 1.6fr) repeat(6, minmax(0, 1fr)) 48px",
};

/** The results table at a small size. Rows are placed by hand so they can glide past each other. */
const Standings = ({ mine }: { mine: number | undefined }) => {
    const { t } = useTranslation();
    const rows = [
        ...FIELD.map((row, index) => ({ ...row, key: index, own: false })),
        {
            width: "",
            scores: [100, 100, mine, 0, undefined, undefined],
            key: FIELD.length,
            own: true,
        },
    ].map((row) => ({
        ...row,
        total: row.scores.reduce<number>((sum, score) => sum + (score ?? 0), 0),
    }));
    // ties go to the field, so the viewer only climbs by actually scoring more
    const order = [...rows].sort((a, b) => b.total - a.total || Number(a.own) - Number(b.own));

    return (
        <div className="overflow-hidden border-t text-xs">
            <div
                className="bg-muted text-muted-foreground grid h-6 items-center border-b text-[11px]"
                style={columns}
            >
                <span className="pr-2 text-right">{t("contests.leaderboard.rank")}</span>
                <span className="truncate">{t("contests.leaderboard.contestant")}</span>
                {rows[0].scores.map((_, index) => (
                    <span
                        key={index}
                        className="text-foreground text-center font-mono font-semibold"
                    >
                        {problemLetter(index)}
                    </span>
                ))}
                <span className="pr-3 text-right">{t("contests.leaderboard.total")}</span>
            </div>
            <ol className="relative" style={{ height: rows.length * ROW_HEIGHT }}>
                {rows.map((row) => {
                    const place = 1 + rows.filter((other) => other.total > row.total).length;
                    const podium = place <= 3;
                    const position = order.indexOf(row);

                    return (
                        <li
                            key={row.key}
                            className={cn(
                                "absolute inset-x-0 grid items-center font-mono tabular-nums transition-transform duration-700 ease-out",
                                row.own
                                    ? "bg-accent z-10 shadow-[inset_3px_0_0_0_var(--primary)]"
                                    : "bg-card",
                                position < rows.length - 1 && "border-b"
                            )}
                            style={{
                                ...columns,
                                height: ROW_HEIGHT,
                                transform: `translateY(${position * ROW_HEIGHT}px)`,
                            }}
                        >
                            <span
                                className={cn(
                                    "flex items-center justify-end gap-1 pr-2",
                                    podium
                                        ? cn("font-semibold", placeTone[place - 1])
                                        : "text-muted-foreground"
                                )}
                            >
                                {podium && <Medal className="size-3 shrink-0" />}
                                {place}
                            </span>
                            {row.own ? (
                                <span className="font-sans font-semibold">
                                    {t("auth.brand.demo.you")}
                                </span>
                            ) : (
                                <span
                                    className={cn(
                                        "bg-muted-foreground/25 h-2 rounded-full",
                                        row.width
                                    )}
                                />
                            )}
                            {row.scores.map((score, index) => (
                                <span
                                    key={index}
                                    className={cn(
                                        "text-center",
                                        score === undefined
                                            ? "text-muted-foreground/60"
                                            : cn(
                                                  "font-semibold",
                                                  statusText[problemStatus(score, 100)]
                                              )
                                    )}
                                >
                                    {score ?? "–"}
                                </span>
                            ))}
                            <span className="pr-3 text-right font-semibold">{row.total}</span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
};

/**
 * The product in miniature, for visitors who have never seen it: the contest header with its
 * problem tiles and clock, a submission being judged cell by cell, and the standings reacting
 * to it. Built from the arena's own vocabulary and purely decorative (hidden from screen
 * readers); the script loops, and stands still on the final frame with reduced motion.
 */
export const ArenaDemo = ({ className }: { className?: string }) => {
    const { t } = useTranslation();
    const step = useDemoStep();
    const judging = step % 2 === 0;
    const run = RUNS[step < 2 ? 0 : 1];
    // what the contestant has banked so far: nothing, then the first run, then the second
    const banked = step === 0 ? undefined : step === LAST_STEP ? RUNS[1].score : RUNS[0].score;
    const statuses: ProblemStatus[] = [
        "full",
        "full",
        banked === undefined ? "unattempted" : banked >= 100 ? "full" : "partial",
        "zero",
        "unattempted",
        "unattempted",
    ];

    return (
        <div aria-hidden className={cn("panel overflow-hidden select-none", className)}>
            <div className="bg-card/50 relative flex items-center gap-3 border-b px-3.5 py-2.5">
                <span className="bg-ok animate-breathe size-2 shrink-0 rounded-full" />
                <span className="hidden truncate text-sm font-semibold tracking-tight sm:inline">
                    {t("auth.brand.demo.contest")}
                </span>
                <span className="flex gap-1">
                    {statuses.map((status, index) => (
                        <span
                            key={index}
                            className={cn(
                                "relative flex size-7 items-center justify-center overflow-hidden rounded-md border font-mono text-xs font-semibold transition-colors duration-500",
                                tileTone[status],
                                index === SUBMITTED_PROBLEM && "ring-primary ring-2"
                            )}
                        >
                            {problemLetter(index)}
                            {status === "partial" && (
                                <span className="bg-partial absolute bottom-0 left-0 h-[3px] w-2/5" />
                            )}
                        </span>
                    ))}
                </span>
                <span className="ml-auto flex items-baseline gap-2">
                    <span className="eyebrow hidden 2xl:inline">{t("auth.brand.demo.left")}</span>
                    <DemoClock />
                </span>
            </div>
            <div className="grid xl:grid-cols-2 xl:divide-x">
                <div className="flex min-h-[188px] flex-col gap-2 p-3.5">
                    <span className="eyebrow">{t("auth.brand.demo.submission")}</span>
                    <Submission key={step} run={run} judging={judging} />
                </div>
                <div className="hidden flex-col gap-2 pt-3.5 xl:flex">
                    <span className="eyebrow px-3.5">{t("auth.brand.demo.standings")}</span>
                    <Standings mine={banked} />
                </div>
            </div>
        </div>
    );
};
