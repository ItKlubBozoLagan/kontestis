import type { Cluster, Testcase } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import {
    ChevronRight,
    ChevronsUpDown,
    Code2,
    ExternalLink,
    FileUp,
    History,
    LayoutGrid,
    ListChecks,
    type LucideIcon,
    NotebookPen,
    Plus,
    Save,
    SlidersHorizontal,
    Wand2,
} from "lucide-react";
import { type ComponentProps, type KeyboardEvent, type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { problemQueries, type VisibleProblem } from "@/api/problems";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { problemLetter } from "@/features/arena/model";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import { CreateClusterDialog } from "@/features/management/clusters/CreateClusterDialog";
import { CreateTestcaseDialog } from "@/features/management/clusters/CreateTestcaseDialog";
import { CreateGeneratorDialog } from "@/features/management/generators/CreateGeneratorDialog";
import { GeneratorStateIcon } from "@/features/management/problems/GeneratorStateBadge";
import { statusTone, toneSoft, toneText } from "@/features/management/problems/readiness";
import { CheckGlyph, ReadinessBar } from "@/features/management/problems/ReadinessBar";
import type { Studio } from "@/features/management/problems/studio";
import {
    currentClusterId,
    problemPath,
    type ProblemView,
    type StudioLocation,
    viewPath,
} from "@/features/management/problems/studioPaths";
import { cn } from "@/lib/utils";

const nodeClass = cn(
    "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors outline-none",
    "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
    "focus-visible:ring-ring focus-visible:ring-2",
    "aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-medium"
);

const Node = ({
    to,
    active,
    icon: Icon,
    lead,
    children,
    trailing,
}: {
    to: string;
    active: boolean;
    icon?: LucideIcon;
    /** Replaces the icon, e.g. with a generation state glyph. */
    lead?: ReactNode;
    children: ReactNode;
    trailing?: ReactNode;
}) => (
    <Link to={to} data-tree-node aria-current={active ? "page" : undefined} className={nodeClass}>
        {lead ?? (Icon && <Icon aria-hidden className="size-4 shrink-0 opacity-70" />)}
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {trailing}
    </Link>
);

const Group = ({
    label,
    aside,
    action,
    children,
}: {
    label: string;
    aside?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
}) => (
    <section className="flex flex-col gap-0.5">
        <div className="flex h-7 items-center gap-2 pr-1 pl-2">
            <h3 className="eyebrow flex-1">{label}</h3>
            {aside}
            {action}
        </div>
        {children}
    </section>
);

const Count = ({ children }: { children: ReactNode }) => (
    <span className="text-muted-foreground font-mono text-xs tabular-nums">{children}</span>
);

// receives the dialog trigger's props (onClick, aria-*, ref) from `DialogTrigger asChild`
const AddButton = ({ label, ...props }: { label: string } & ComponentProps<typeof Button>) => (
    <Button
        {...props}
        variant="ghost"
        size="icon-xs"
        aria-label={label}
        title={label}
        className="text-muted-foreground hover:text-foreground"
    >
        <Plus />
    </Button>
);

const Hint = ({ children }: { children: ReactNode }) => (
    <p className="text-muted-foreground px-2 py-1 text-xs">{children}</p>
);

const Unsaved = () => {
    const { t } = useTranslation();

    return (
        <span
            title={t("managementProblems.draft.unsaved")}
            className="bg-partial size-1.5 shrink-0 rounded-full"
        >
            <span className="sr-only">{t("managementProblems.draft.unsaved")}</span>
        </span>
    );
};

type Context = { studio: Studio; location: StudioLocation };

/** How a testcase gets its input, as the tree's trailing hint: "⌁ 5" or an upload mark. */
const TestcaseSource = ({ testcase }: { testcase: Testcase }) => {
    const { t } = useTranslation();

    return testcase.input_type === "generator" ? (
        <span
            title={t("managementProblems.types.generator")}
            className="text-muted-foreground flex max-w-16 items-center gap-1 font-mono text-[11px]"
        >
            <Wand2 aria-hidden className="size-3 shrink-0 opacity-70" />
            <span className="truncate">{testcase.generator_input}</span>
        </span>
    ) : (
        <span title={t("managementProblems.types.manual")} className="text-muted-foreground">
            <FileUp aria-hidden className="size-3 opacity-70" />
            <span className="sr-only">{t("managementProblems.types.manual")}</span>
        </span>
    );
};

const TestcaseList = ({ studio, location, cluster }: Context & { cluster: Cluster }) => {
    const { t } = useTranslation();
    const { base, problem, canEdit } = studio;
    const { data, isPending } = useQuery(problemQueries.testcases(problem.id, cluster.id));
    const clusterBase = `${base}/${cluster.id}`;

    const testcases = useMemo(
        () => [...(data ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)),
        [data]
    );

    if (isPending) return <Skeleton className="mx-2 my-1 ml-7 h-5" />;

    return (
        <ul className="ml-[1.1rem] flex flex-col gap-px border-l pl-1.5">
            {testcases.map((testcase, index) => (
                <li key={testcase.id.toString()} className="flex">
                    <Node
                        to={`${clusterBase}/${testcase.id}`}
                        lead={<GeneratorStateIcon state={testcase.status} />}
                        active={
                            location.kind === "testcase" &&
                            location.testcaseId === testcase.id.toString()
                        }
                        trailing={<TestcaseSource testcase={testcase} />}
                    >
                        {t("managementProblems.testcases.name", { index: index + 1 })}
                    </Node>
                </li>
            ))}
            {testcases.length === 0 && (
                <li>
                    <Hint>{t("managementProblems.testcases.empty")}</Hint>
                </li>
            )}
            {canEdit && (
                <li>
                    <CreateTestcaseDialog
                        problemId={problem.id}
                        clusterId={cluster.id}
                        nextIndex={testcases.length + 1}
                        basePath={clusterBase}
                        trigger={
                            <Button
                                variant="ghost"
                                size="xs"
                                className="text-muted-foreground hover:text-foreground w-full justify-start"
                            >
                                <Plus />
                                {t("managementProblems.testcases.create")}
                            </Button>
                        }
                    />
                </li>
            )}
        </ul>
    );
};

const ClusterNode = ({
    studio,
    location,
    cluster,
    index,
    expanded,
    onToggle,
}: Context & {
    cluster: Cluster;
    index: number;
    expanded: boolean;
    onToggle: () => void;
}) => {
    const { t } = useTranslation();
    const name = t("managementProblems.clusters.name", { index: index + 1 });
    const listId = `studio-cluster-${cluster.id}`;

    return (
        <li>
            <div className="flex items-center">
                <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-expanded={expanded}
                    aria-controls={expanded ? listId : undefined}
                    aria-label={t(
                        expanded
                            ? "managementProblems.studio.collapse"
                            : "managementProblems.studio.expand",
                        { name }
                    )}
                    onClick={onToggle}
                    className="text-muted-foreground w-5"
                >
                    <ChevronRight className={cn("transition-transform", expanded && "rotate-90")} />
                </Button>
                <Node
                    to={`${studio.base}/${cluster.id}`}
                    lead={<GeneratorStateIcon state={cluster.status} />}
                    active={
                        location.kind === "cluster" && location.clusterId === cluster.id.toString()
                    }
                    trailing={
                        cluster.is_sample ? (
                            <span className="eyebrow text-[10px]">
                                {t("managementProblems.clusters.sample")}
                            </span>
                        ) : (
                            <Count>{cluster.awarded_score}</Count>
                        )
                    }
                >
                    {name}
                </Node>
            </div>
            {expanded && (
                <div id={listId} className="py-0.5">
                    <TestcaseList studio={studio} location={location} cluster={cluster} />
                </div>
            )}
        </li>
    );
};

const check = (studio: Studio, id: string) => studio.readiness?.checks.find((it) => it.id === id);

const TestsGroup = ({ studio, location }: Context) => {
    const { t } = useTranslation();
    const { problem, base, canEdit } = studio;
    const { data: clusters, isPending } = useQuery(pollingClusters(problem.id));
    // explicit user choices; the cluster in the URL is expanded unless collapsed by hand
    const [toggled, setToggled] = useState<Record<string, boolean>>({});
    const current = currentClusterId(location);

    const isExpanded = (id: string) => toggled[id] ?? id === current;

    return (
        <Group
            label={t("managementProblems.studio.tests")}
            action={
                canEdit && (
                    <CreateClusterDialog
                        problemId={problem.id}
                        problemTitle={problem.title}
                        basePath={base}
                        trigger={<AddButton label={t("managementProblems.clusters.create")} />}
                    />
                )
            }
        >
            <ul className="flex flex-col gap-px">
                <li className="flex">
                    <Node
                        to={viewPath(base, "tests")}
                        icon={ListChecks}
                        active={location.kind === "root" && location.view === "tests"}
                        trailing={
                            <>
                                {clusters && <Count>{clusters.length}</Count>}
                                <CheckGlyph check={check(studio, "tests")} />
                            </>
                        }
                    >
                        {t("managementProblems.studio.allClusters")}
                    </Node>
                </li>
                {isPending && (
                    <li>
                        <Skeleton className="mx-2 my-1 h-5" />
                    </li>
                )}
                {clusters?.map((cluster, index) => {
                    const id = cluster.id.toString();

                    return (
                        <ClusterNode
                            key={id}
                            studio={studio}
                            location={location}
                            cluster={cluster}
                            index={index}
                            expanded={isExpanded(id)}
                            onToggle={() =>
                                setToggled((value) => ({ ...value, [id]: !isExpanded(id) }))
                            }
                        />
                    );
                })}
            </ul>
            {clusters?.length === 0 && <Hint>{t("managementProblems.studio.noClusters")}</Hint>}
        </Group>
    );
};

const GeneratorsGroup = ({ studio, location }: Context) => {
    const { t } = useTranslation();
    const { base, problem, canEdit } = studio;
    const { data: generators } = useQuery(problemQueries.generators(problem.id));

    return (
        <Group
            label={t("managementProblems.problem.generators")}
            action={
                canEdit && (
                    <CreateGeneratorDialog
                        problemId={problem.id}
                        trigger={<AddButton label={t("managementProblems.generators.create")} />}
                    />
                )
            }
        >
            <ul className="flex flex-col gap-px">
                <li className="flex">
                    <Node
                        to={`${base}/generators`}
                        icon={LayoutGrid}
                        active={location.kind === "generators"}
                        trailing={generators && <Count>{generators.length}</Count>}
                    >
                        {t("managementProblems.studio.allGenerators")}
                    </Node>
                </li>
                {generators?.map((generator) => (
                    <li key={generator.id.toString()} className="flex">
                        <Node
                            to={`${base}/generators/${generator.id}`}
                            icon={Wand2}
                            active={
                                location.kind === "generator" &&
                                location.generatorId === generator.id.toString()
                            }
                            trailing={
                                <span className="text-muted-foreground font-mono text-[11px]">
                                    {generator.language}
                                </span>
                            }
                        >
                            {generator.name}
                        </Node>
                    </li>
                ))}
            </ul>
        </Group>
    );
};

/** The problem's name as a menu of its siblings: authors move between problems all the time. */
const ProblemSwitcher = ({ studio, siblings }: { studio: Studio; siblings: VisibleProblem[] }) => {
    const { t } = useTranslation();
    const { contest, problem } = studio;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={t("managementProblems.studio.switch")}
                className="hover:bg-secondary/60 focus-visible:ring-ring -mx-1 flex min-w-0 items-center gap-1 rounded-md px-1 text-left text-[15px] leading-6 font-semibold outline-none focus-visible:ring-2"
            >
                <span className="truncate">{problem.title}</span>
                <ChevronsUpDown className="text-muted-foreground size-3.5 shrink-0" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
                <DropdownMenuLabel className="eyebrow truncate">{contest.name}</DropdownMenuLabel>
                {siblings.map((sibling, index) => (
                    <DropdownMenuItem key={sibling.id.toString()} asChild>
                        <Link
                            to={problemPath(contest.id, sibling.id)}
                            aria-current={sibling.id === problem.id ? "page" : undefined}
                            className="aria-[current=page]:bg-secondary"
                        >
                            <span className="w-5 shrink-0 font-mono text-xs font-semibold">
                                {problemLetter(index)}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{sibling.title}</span>
                            <Count>{sibling.score}</Count>
                        </Link>
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link to={`/management/${contest.id}/problems`}>
                        <LayoutGrid />
                        {t("managementProblems.studio.allProblems")}
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

/** Who this problem is and how close it is to being usable, at the top of the tree. */
const Identity = ({ studio, siblings }: { studio: Studio; siblings: VisibleProblem[] }) => {
    const { t } = useTranslation();
    const { problem, index, readiness, draft, canEdit } = studio;
    const tone = readiness ? statusTone[readiness.status] : "idle";

    return (
        <div className="flex flex-col gap-2.5 px-2 pt-1">
            <div className="flex items-start gap-2.5">
                <span
                    className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-semibold",
                        toneSoft[tone]
                    )}
                >
                    {index === -1 ? "·" : problemLetter(index)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                    <ProblemSwitcher studio={studio} siblings={siblings} />
                    <span className="text-muted-foreground font-mono text-xs tabular-nums">
                        {t("managementProblems.studio.points", { count: problem.score })}
                    </span>
                </div>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground"
                            asChild
                        >
                            <Link
                                to={`/problem/${problem.id}`}
                                aria-label={t("managementProblems.problem.viewPublic")}
                            >
                                <ExternalLink />
                            </Link>
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t("managementProblems.problem.viewPublic")}</TooltipContent>
                </Tooltip>
            </div>
            {readiness && (
                <div className="flex flex-col gap-1.5">
                    <ReadinessBar readiness={readiness} />
                    <span className={cn("text-xs", toneText[tone])}>{readiness.headline}</span>
                </div>
            )}
            {canEdit && draft.dirty && (
                <div className="border-partial/30 bg-partial/8 flex items-center gap-2 rounded-md border py-1 pr-1 pl-2.5">
                    <span className="text-partial min-w-0 flex-1 truncate text-xs font-medium">
                        {t("managementProblems.draft.unsaved")}
                    </span>
                    <Button
                        size="xs"
                        variant="outline"
                        disabled={draft.saving}
                        onClick={() => void draft.save()}
                    >
                        <Save />
                        {t("common.save")}
                    </Button>
                </div>
            )}
        </div>
    );
};

/** The fold toggle sitting in front of a cluster's node, if the node is a cluster. */
const foldOf = (node: HTMLElement) => {
    const toggle = node.previousElementSibling;

    return toggle instanceof HTMLButtonElement && toggle.hasAttribute("aria-expanded")
        ? toggle
        : undefined;
};

/**
 * The tree under the keyboard, like a file explorer: ↑ and ↓ (Home, End) move between its
 * entries, → and ← unfold and fold a cluster.
 */
const walkTree = (event: KeyboardEvent<HTMLElement>) => {
    const nodes = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-tree-node]")];
    const index = nodes.indexOf(document.activeElement as HTMLElement);

    if (index === -1) return;

    const target = new Map([
        ["ArrowUp", index - 1],
        ["ArrowDown", index + 1],
        ["Home", 0],
        ["End", nodes.length - 1],
    ]).get(event.key);

    if (target !== undefined) {
        event.preventDefault();
        nodes[target]?.focus();

        return;
    }

    const fold = foldOf(nodes[index]);

    if (!fold) return;

    const expanded = fold.getAttribute("aria-expanded") === "true";

    if ((event.key === "ArrowRight" && !expanded) || (event.key === "ArrowLeft" && expanded)) {
        event.preventDefault();
        fold.click();
    }
};

const problemNodes: { view: ProblemView; icon: LucideIcon; check?: string }[] = [
    { view: "statement", icon: NotebookPen, check: "statement" },
    { view: "setup", icon: SlidersHorizontal, check: "checker" },
    { view: "solution", icon: Code2, check: "solution" },
];

/**
 * Left pane of the problem studio: the problem as a tree — its own editors, its clusters with
 * their testcases, its generators — each node carrying the state that decides whether the
 * problem is ready, so what still needs work is visible without opening anything.
 */
export const ProblemStudioTree = ({
    studio,
    siblings,
    location,
}: {
    studio: Studio;
    /** The contest's problems in contest order. */
    siblings: VisibleProblem[];
    location: StudioLocation;
}) => {
    const { t } = useTranslation();
    const { base, draft } = studio;
    const view = location.kind === "root" ? location.view : undefined;

    return (
        // arrow keys walk the links inside, like a file explorer; the nav itself stays a landmark
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <nav
            aria-label={t("managementProblems.studio.nav")}
            onKeyDown={walkTree}
            className="flex flex-col gap-4"
        >
            <Identity studio={studio} siblings={siblings} />
            <ul className="flex flex-col gap-px">
                {problemNodes.map((node) => (
                    <li key={node.view} className="flex">
                        <Node
                            to={viewPath(base, node.view)}
                            icon={node.icon}
                            active={view === node.view}
                            trailing={
                                <>
                                    {draft.dirtyViews.has(node.view) && <Unsaved />}
                                    {node.check && <CheckGlyph check={check(studio, node.check)} />}
                                </>
                            }
                        >
                            {t(`managementProblems.views.${node.view}`)}
                        </Node>
                    </li>
                ))}
            </ul>
            <TestsGroup studio={studio} location={location} />
            <GeneratorsGroup studio={studio} location={location} />
            <ul className="flex flex-col gap-px border-t pt-3">
                <li className="flex">
                    <Node
                        to={viewPath(base, "submissions")}
                        icon={History}
                        active={view === "submissions"}
                    >
                        {t("managementProblems.views.submissions")}
                    </Node>
                </li>
            </ul>
        </nav>
    );
};
