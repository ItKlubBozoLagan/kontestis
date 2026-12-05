import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";

import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { Arena } from "@/features/arena/context";
import { RunDetails } from "@/features/arena/RunDetails";
import { OPENED_HERE, restoreFocusAfterInspector } from "@/features/arena/RunList";

/**
 * Submission details as a sheet over the arena, driven by `?run=<id>`. The statement, the
 * draft and the scroll position underneath stay exactly where they were, and the URL is still
 * shareable.
 */
export const RunInspector = ({ arena }: { arena: Arena }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [params, setParams] = useSearchParams();
    const run = params.get("run");
    const submissionId = run && /^\d+$/.test(run) ? run : null;

    // Closing must not leave a trace in the history: Back should then leave the problem, not
    // reopen the sheet or land on a duplicate of this page. An inspector opened from inside the
    // app is its own history entry, so step back out of it; one reached by a link (a shared
    // URL, the verdict toast) has nothing behind it and just drops the parameter in place.
    const close = () => {
        if ((location.state as typeof OPENED_HERE | null)?.inspector) return navigate(-1);

        setParams(
            (previous) => {
                const next = new URLSearchParams(previous);

                next.delete("run");

                return next;
            },
            { replace: true }
        );
    };

    return (
        <Sheet open={!!submissionId} onOpenChange={(open) => !open && close()}>
            <SheetContent
                className="w-full gap-0 overflow-y-auto sm:max-w-2xl"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    restoreFocusAfterInspector();
                }}
            >
                <SheetHeader className="flex-row items-center gap-3 border-b pr-12">
                    <SheetTitle className="text-sm font-medium">
                        {t("submissions.title", { id: submissionId ?? "" })}
                    </SheetTitle>
                    <SheetDescription className="sr-only">{arena.contest.name}</SheetDescription>
                    <Link
                        to={`/submission/${submissionId}`}
                        className="text-muted-foreground hover:text-foreground ml-auto flex items-center gap-1 text-xs"
                    >
                        <ExternalLink className="size-3.5" />
                        {t("arena.runs.openPage")}
                    </Link>
                </SheetHeader>
                <div className="p-4 sm:p-5">
                    {submissionId && (
                        <AsyncBoundary
                            fallback={
                                <div className="flex flex-col gap-4">
                                    <Skeleton className="h-12 w-full" />
                                    <Skeleton className="h-16 w-full" />
                                    <Skeleton className="h-48 w-full" />
                                </div>
                            }
                        >
                            <RunDetails
                                submissionId={submissionId}
                                onResubmit={(problemId) =>
                                    navigate(`/problem/${problemId}`, { replace: true })
                                }
                            />
                        </AsyncBoundary>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
};
