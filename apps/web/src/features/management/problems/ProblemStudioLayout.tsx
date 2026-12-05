import type { Contest } from "@kontestis/models";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation, useNavigate, useParams, useSearchParams } from "react-router";

import { problemQueries, type VisibleProblem } from "@/api/problems";
import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { problemLetter, sortProblems } from "@/features/arena/model";
import { ProblemStudioTree } from "@/features/management/problems/ProblemStudioTree";
import type { Studio, StudioDocument } from "@/features/management/problems/studio";
import {
    parseStudioLocation,
    problemPath,
    type StudioLocation,
} from "@/features/management/problems/studioPaths";
import { UnsavedGuard } from "@/features/management/problems/UnsavedGuard";
import { useProblemDraft } from "@/features/management/problems/useProblemDraft";
import { useReadiness } from "@/features/management/problems/useReadiness";
import { useFillHeight, useMediaQuery, WIDE } from "@/features/management/shared/viewport";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";

const TREE_KEY = "@kontestis/web/studio-tree";

/**
 * Whether the author folded the tree away (desktop only) to give the editor the whole width.
 * Remembered per browser: it is a preference about the screen, not about one problem.
 */
const useTreeToggle = () => {
    const [hidden, setHidden] = useState(() => localStorage.getItem(TREE_KEY) === "hidden");

    return {
        hidden,
        toggle: () => {
            localStorage.setItem(TREE_KEY, hidden ? "shown" : "hidden");
            setHidden(!hidden);
        },
    };
};

/** What the collapsed tree says about where the author is. */
const useLocationLabel = (location: StudioLocation) => {
    const { t } = useTranslation();

    switch (location.kind) {
        case "root":
            return t(`managementProblems.views.${location.view}`);
        case "cluster":
        case "testcase":
            return t("managementProblems.studio.tests");
        default:
            return t("managementProblems.problem.generators");
    }
};

const StudioFrame = ({ contest, problem }: { contest: Contest; problem: VisibleProblem }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const routerLocation = useLocation();
    const [params] = useSearchParams();
    const { canEdit } = useContestAccess(contest);
    const { data: siblings = [] } = useQuery({
        ...problemQueries.byContest(contest.id),
        select: sortProblems,
    });
    const base = problemPath(contest.id, problem.id);
    const { form, draft } = useProblemDraft(problem, base);
    const readiness = useReadiness(contest.id, [problem]).get(problem.id.toString());
    const page = useRef<StudioDocument | null>(null);
    const bypass = useRef(false);
    const tree = useTreeToggle();
    // beside the editor the tree is pinned and scrolls on its own, exactly as tall as the window
    const pinned = useFillHeight<HTMLElement>(useMediaQuery(WIDE) && !tree.hidden, 320);
    // the mobile tree stays open only until the next navigation
    const [openAt, setOpenAt] = useState<string | null>(null);
    const open = openAt === routerLocation.key;

    const location = parseStudioLocation(routerLocation.pathname, base, params);
    const label = useLocationLabel(location);
    const index = siblings.findIndex((it) => it.id === problem.id);

    useEffect(() => {
        bypass.current = false;
    }, [routerLocation.key]);

    const studio: Studio = {
        contest,
        problem,
        index,
        base,
        canEdit,
        readiness,
        form,
        draft,
        page,
        tree,
        leave: (to) => {
            bypass.current = true;
            navigate(to);
        },
    };

    useHotkeys({
        "mod+s": (event) => {
            // the browser's "save page" is never what an author means here
            event.preventDefault();

            if (!canEdit) return;

            if (page.current?.dirty) void page.current.save();
            else if (draft.dirty) void draft.save();
        },
    });

    return (
        <div
            className={cn(
                "grid items-start gap-4 lg:gap-6",
                !tree.hidden && "lg:grid-cols-[17.5rem_minmax(0,1fr)]"
            )}
        >
            <aside
                ref={pinned.ref}
                style={{ maxHeight: pinned.height }}
                className={cn(
                    "panel lg:sticky lg:top-4 lg:overflow-y-auto",
                    tree.hidden && "lg:hidden"
                )}
            >
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls="problem-studio-tree"
                    onClick={() => setOpenAt(open ? null : routerLocation.key)}
                    className="focus-visible:ring-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left outline-none focus-visible:ring-2 lg:hidden"
                >
                    <span className="bg-secondary flex size-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold">
                        {index === -1 ? "·" : problemLetter(index)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-semibold">{problem.title}</span>
                        <span className="text-muted-foreground truncate text-xs">{label}</span>
                    </span>
                    {draft.dirty && <span className="bg-partial size-1.5 rounded-full" />}
                    <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        {t("managementProblems.studio.nav")}
                        <ChevronDown className={cn("size-4 transition", open && "rotate-180")} />
                    </span>
                </button>
                <div
                    id="problem-studio-tree"
                    className={cn("border-t p-2 lg:block lg:border-t-0", !open && "hidden")}
                >
                    <ProblemStudioTree studio={studio} siblings={siblings} location={location} />
                </div>
            </aside>
            <div className="min-w-0">
                <AsyncBoundary>
                    <Outlet context={studio} />
                </AsyncBoundary>
            </div>
            <UnsavedGuard studio={studio} bypass={bypass} />
        </div>
    );
};

/**
 * The problem studio, everything under `problems/:problemId`: a persistent tree of the problem
 * next to the page being edited. It owns the problem's draft, ⌘S and the unsaved-changes
 * guard, so the pages inside only describe their own forms.
 */
export const ProblemStudioLayout = () => {
    const contest = useManagedContest();
    const { problemId = "0" } = useParams<{ problemId: string }>();
    const { data: problem } = useSuspenseQuery(problemQueries.detail(problemId));

    // keyed: another problem is another draft
    return <StudioFrame key={problem.id.toString()} contest={contest} problem={problem} />;
};
