import { useSearchParams } from "react-router";

import { Form } from "@/components/ui/form";
import { ClustersOverview } from "@/features/management/clusters/ClustersOverview";
import { SetupView } from "@/features/management/problems/SetupView";
import { SolutionView } from "@/features/management/problems/SolutionView";
import { StatementView } from "@/features/management/problems/StatementView";
import { useStudio } from "@/features/management/problems/studio";
import { studioView } from "@/features/management/problems/studioPaths";
import { SubmissionsView } from "@/features/management/problems/SubmissionsView";

/** The views editing the problem's draft; they render inside the studio's one form. */
const editors = {
    statement: StatementView,
    setup: SetupView,
    solution: SolutionView,
};

/**
 * Root of the problem studio. `?view=` picks what is on screen — the statement (the default),
 * the setup, the reference solution, the tests or the submissions — without leaving the route,
 * so the draft the first three share stays mounted while the author moves between them.
 */
export const ProblemManagePage = () => {
    const { form } = useStudio();
    const [params] = useSearchParams();
    const view = studioView(params);

    if (view === "tests") return <ClustersOverview />;

    if (view === "submissions") return <SubmissionsView />;

    const Editor = editors[view];

    return (
        <Form {...form}>
            <Editor />
        </Form>
    );
};
