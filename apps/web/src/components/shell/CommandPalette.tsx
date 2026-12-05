import { useQuery } from "@tanstack/react-query";
import {
    Activity,
    Building2,
    ChartNoAxesColumn,
    House,
    Inbox,
    Keyboard,
    Languages,
    Library,
    LogOut,
    Moon,
    Settings2,
    Sun,
    Trophy,
    User,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { useCurrentUser, useLogout } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { organisationQueries } from "@/api/organisations";
import { problemQueries, type VisibleProblem } from "@/api/problems";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandShortcut,
} from "@/components/ui/command";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { problemLetter, problemStatus, sortProblems, statusText } from "@/features/arena/model";
import { compareContests, contestPhase } from "@/lib/contest";
import { formatDate } from "@/lib/format";
import { isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useOrganisationStore } from "@/stores/organisation";
import { restoreFocusAfterPalette, useUiStore } from "@/stores/ui";

const IDLE_CONTESTS = 5;
const MAX_PROBLEMS = 40;

const fold = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036F]/g, "")
        .replaceAll("đ", "d")
        .toLowerCase();

/**
 * Every typed word has to appear in the item. cmdk's default fuzzy matcher is far too generous
 * for names ("per" matching "Šašave o-pe-r-acije"); diacritics are ignored so "sokic" finds Sokić.
 */
const matchWords = (value: string, search: string, keywords?: string[]) => {
    const haystack = fold(`${value} ${keywords?.join(" ") ?? ""}`);
    const needle = fold(search);

    if (!needle.split(/\s+/).every((word) => haystack.includes(word))) return 0;

    // an item whose first word is exactly what was typed wins: "c" is problem C, not every
    // title that happens to contain a c
    return haystack.split(" ")[0] === needle ? 1 : 0.5;
};

const Letter = ({ children, className }: { children: ReactNode; className?: string }) => (
    <span
        className={cn(
            "bg-muted flex size-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold",
            className
        )}
    >
        {children}
    </span>
);

const WORKSPACE_SECTIONS = [
    "overview",
    "problems",
    "announcements",
    "questions",
    "participants",
    "results",
] as const;

/**
 * The contest the viewer is in right now, first in the list. In the arena its problems open as
 * a contestant sees them; in the organiser workspace they open in the studio, next to the
 * workspace's own sections — the palette never throws an organiser into the participant view.
 */
const ContestGroup = ({
    contestId,
    heading,
    workspace,
    exam,
    problems,
    scores,
    go,
}: {
    contestId: string;
    heading: string;
    workspace: boolean;
    exam: boolean;
    problems: VisibleProblem[];
    scores: Record<string, number> | undefined;
    go: (to: string) => void;
}) => {
    const { t } = useTranslation();

    return (
        <CommandGroup heading={heading}>
            {problems.map((problem, index) => {
                const score = scores?.[problem.id.toString()];

                return (
                    <CommandItem
                        key={problem.id.toString()}
                        value={`${problemLetter(index)} ${problem.title} ${problem.id}`}
                        onSelect={() =>
                            go(
                                workspace
                                    ? `/management/${contestId}/problems/${problem.id}`
                                    : `/problem/${problem.id}`
                            )
                        }
                    >
                        <Letter
                            className={
                                workspace
                                    ? undefined
                                    : statusText[problemStatus(score, problem.score)]
                            }
                        >
                            {problemLetter(index)}
                        </Letter>
                        <span className="truncate">{problem.title}</span>
                        <CommandShortcut>
                            {workspace ? problem.score : `${score ?? "–"}/${problem.score}`}
                        </CommandShortcut>
                    </CommandItem>
                );
            })}
            {workspace ? (
                <>
                    {WORKSPACE_SECTIONS.filter((section) => section !== "results" || exam).map(
                        (section, index) => (
                            <CommandItem
                                key={section}
                                value={`${t(`management.layout.tabs.${section}`)} ${section}`}
                                onSelect={() => go(`/management/${contestId}/${section}`)}
                            >
                                <Settings2 />
                                {t(`management.layout.tabs.${section}`)}
                                <CommandShortcut>{index + 1}</CommandShortcut>
                            </CommandItem>
                        )
                    )}
                    <CommandItem
                        value={`${t("management.layout.openAsParticipant")} participant arena`}
                        onSelect={() => go(`/contest/${contestId}`)}
                    >
                        <Trophy />
                        {t("management.layout.openAsParticipant")}
                        <CommandShortcut>G V</CommandShortcut>
                    </CommandItem>
                </>
            ) : (
                <>
                    <CommandItem
                        value="standings leaderboard poredak"
                        onSelect={() => go(`/contest/${contestId}/standings`)}
                    >
                        <ChartNoAxesColumn />
                        {t("arena.tabs.standings")}
                        <CommandShortcut>G S</CommandShortcut>
                    </CommandItem>
                    <CommandItem
                        value="inbox announcements questions obavijesti pitanja"
                        onSelect={() => go(`/contest/${contestId}/inbox`)}
                    >
                        <Inbox />
                        {t("arena.tabs.inbox")}
                        <CommandShortcut>G I</CommandShortcut>
                    </CommandItem>
                </>
            )}
        </CommandGroup>
    );
};

/**
 * ⌘K: one box that reaches every contest, every problem and every action. While a contest is
 * open its own problems come first — "⌘K, c, Enter" jumps to problem C — and they lead to the
 * side of it the viewer is on: the arena for contestants, the studio in the organiser workspace.
 */
export const CommandPalette = ({ temporary = false }: { temporary?: boolean }) => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const user = useCurrentUser();
    const logout = useLogout();
    const { resolvedTheme, setTheme } = useTheme();
    const open = useUiStore((state) => state.paletteOpen);
    const setOpen = useUiStore((state) => state.setPaletteOpen);
    const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen);
    const arenaContestId = useUiStore((state) => state.arenaContestId);
    const workspaceContestId = useUiStore((state) => state.workspaceContestId);
    const hereId = arenaContestId ?? workspaceContestId;
    const { organisationId, select } = useOrganisationStore();
    const [search, setSearch] = useState("");

    const { data: contests = [] } = useQuery({ ...contestQueries.all(), enabled: open });
    const { data: problems = [] } = useQuery({
        ...problemQueries.summaries(),
        enabled: open && !temporary,
    });
    const { data: organisations = [] } = useQuery({
        ...organisationQueries.all(),
        enabled: open && !temporary,
    });
    const { data: arenaProblems = [] } = useQuery({
        ...problemQueries.byContest(hereId ?? "0"),
        enabled: open && !!hereId,
    });
    const { data: scores } = useQuery({ ...problemQueries.scores(), enabled: open });

    const query = search.trim();
    const sortedContests = useMemo(() => [...contests].sort(compareContests), [contests]);
    const hereContest = contests.find((it) => it.id.toString() === hereId);
    const matchingProblems = useMemo(() => {
        if (query.length < 2) return [];

        const needle = query.toLowerCase();

        const inArena = new Set(arenaProblems.map((it) => it.id));

        return problems
            .filter(
                (it) =>
                    !inArena.has(it.id) &&
                    (it.title.toLowerCase().includes(needle) ||
                        it.contest_name.toLowerCase().includes(needle) ||
                        it.tags.some((tag) => tag.toLowerCase().includes(needle)))
            )
            .slice(0, MAX_PROBLEMS);
    }, [problems, arenaProblems, query]);

    const run = (action: () => void) => {
        setOpen(false);
        setSearch("");
        action();
    };
    const go = (to: string) => run(() => navigate(to));

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (!next) setSearch("");
            }}
        >
            <DialogContent
                className="top-[16%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
                showCloseButton={false}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    restoreFocusAfterPalette();
                }}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>{t("shell.palette.title")}</DialogTitle>
                    <DialogDescription>{t("shell.palette.placeholder")}</DialogDescription>
                </DialogHeader>
                <Command
                    filter={matchWords}
                    className="**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-item]]:py-2"
                >
                    <CommandInput
                        value={search}
                        onValueChange={setSearch}
                        placeholder={t("shell.palette.placeholder")}
                    />
                    <CommandList className="max-h-[min(60vh,28rem)]">
                        <CommandEmpty>{t("shell.palette.empty")}</CommandEmpty>

                        {hereId && (
                            <ContestGroup
                                contestId={hereId}
                                heading={hereContest?.name ?? t("shell.palette.thisContest")}
                                workspace={!arenaContestId}
                                exam={hereContest?.exam ?? false}
                                problems={sortProblems(arenaProblems)}
                                scores={scores}
                                go={go}
                            />
                        )}

                        <CommandGroup heading={t("shell.palette.goTo")}>
                            <CommandItem value="home dashboard početna" onSelect={() => go("/")}>
                                <House />
                                {t("nav.dashboard")}
                                <CommandShortcut>G H</CommandShortcut>
                            </CommandItem>
                            {!temporary && (
                                <>
                                    <CommandItem
                                        value="contests natjecanja"
                                        onSelect={() => go("/contests")}
                                    >
                                        <Trophy />
                                        {t("nav.contests")}
                                        <CommandShortcut>G C</CommandShortcut>
                                    </CommandItem>
                                    <CommandItem
                                        value="problems archive zadaci"
                                        onSelect={() => go("/problems")}
                                    >
                                        <Library />
                                        {t("nav.problems")}
                                        <CommandShortcut>G P</CommandShortcut>
                                    </CommandItem>
                                    <CommandItem
                                        value="management upravljanje"
                                        onSelect={() => go("/management")}
                                    >
                                        <Settings2 />
                                        {t("nav.management")}
                                        <CommandShortcut>G M</CommandShortcut>
                                    </CommandItem>
                                    {isAdmin(user) && (
                                        <CommandItem value="admin" onSelect={() => go("/admin")}>
                                            <Activity />
                                            {t("nav.admin")}
                                        </CommandItem>
                                    )}
                                    <CommandItem
                                        value="account profile račun"
                                        onSelect={() => go("/account")}
                                    >
                                        <User />
                                        {t("nav.account")}
                                        <CommandShortcut>G A</CommandShortcut>
                                    </CommandItem>
                                </>
                            )}
                        </CommandGroup>

                        {sortedContests.length > 0 && (
                            <CommandGroup heading={t("nav.contests")}>
                                {(query
                                    ? sortedContests
                                    : sortedContests.slice(0, IDLE_CONTESTS)
                                ).map((contest) => {
                                    const phase = contestPhase(contest);

                                    return (
                                        <CommandItem
                                            key={contest.id.toString()}
                                            value={`${contest.name} ${contest.id}`}
                                            onSelect={() => go(`/contest/${contest.id}`)}
                                        >
                                            <span
                                                className={cn(
                                                    "mx-1.5 size-2 shrink-0 rounded-full",
                                                    phase === "running"
                                                        ? "bg-ok"
                                                        : phase === "upcoming"
                                                        ? "bg-partial"
                                                        : "bg-muted-foreground/40"
                                                )}
                                            />
                                            <span className="truncate">{contest.name}</span>
                                            <CommandShortcut className="tracking-normal">
                                                {phase === "finished"
                                                    ? formatDate(contest.start_time)
                                                    : t(`phases.${phase}`)}
                                            </CommandShortcut>
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        )}

                        {matchingProblems.length > 0 && (
                            <CommandGroup heading={t("nav.problems")}>
                                {matchingProblems.map((problem) => (
                                    <CommandItem
                                        key={problem.id.toString()}
                                        value={`${problem.title} ${
                                            problem.contest_name
                                        } ${problem.tags.join(" ")} ${problem.id}`}
                                        onSelect={() => go(`/problem/${problem.id}`)}
                                    >
                                        <Library />
                                        <span className="truncate">{problem.title}</span>
                                        <span className="text-muted-foreground truncate text-xs">
                                            {problem.contest_name}
                                        </span>
                                        <CommandShortcut
                                            className={
                                                statusText[
                                                    problemStatus(
                                                        problem.best_score ?? undefined,
                                                        problem.score
                                                    )
                                                ]
                                            }
                                        >
                                            {problem.best_score ?? "–"}/{problem.score}
                                        </CommandShortcut>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}

                        {query && organisations.length > 1 && (
                            <CommandGroup heading={t("nav.switchOrganisation")}>
                                {organisations
                                    .filter((it) => it.id.toString() !== organisationId)
                                    .map((organisation) => (
                                        <CommandItem
                                            key={organisation.id.toString()}
                                            value={`org ${organisation.name} ${organisation.id}`}
                                            onSelect={() =>
                                                run(() => {
                                                    select(organisation.id);
                                                    navigate("/");
                                                })
                                            }
                                        >
                                            <Building2 />
                                            <span className="truncate">{organisation.name}</span>
                                        </CommandItem>
                                    ))}
                            </CommandGroup>
                        )}

                        <CommandGroup heading={t("shell.palette.actions")}>
                            <CommandItem
                                value="theme dark light tema"
                                onSelect={() =>
                                    run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))
                                }
                            >
                                {resolvedTheme === "dark" ? <Sun /> : <Moon />}
                                {t(
                                    resolvedTheme === "dark"
                                        ? "shell.palette.lightTheme"
                                        : "shell.palette.darkTheme"
                                )}
                            </CommandItem>
                            <CommandItem
                                value="language jezik english hrvatski"
                                onSelect={() =>
                                    run(
                                        () =>
                                            void i18n.changeLanguage(
                                                i18n.language === "hr" ? "en" : "hr"
                                            )
                                    )
                                }
                            >
                                <Languages />
                                {t("shell.palette.switchLanguage")}
                            </CommandItem>
                            <CommandItem
                                value="keyboard shortcuts prečaci"
                                onSelect={() => run(() => setShortcutsOpen(true))}
                            >
                                <Keyboard />
                                {t("shell.shortcuts.title")}
                                <CommandShortcut>?</CommandShortcut>
                            </CommandItem>
                            <CommandItem value="log out odjava" onSelect={() => run(logout)}>
                                <LogOut />
                                {t("nav.logout")}
                            </CommandItem>
                        </CommandGroup>
                    </CommandList>
                </Command>
            </DialogContent>
        </Dialog>
    );
};
