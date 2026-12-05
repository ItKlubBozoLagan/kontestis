import { PanelLeftClose, PanelLeftOpen, Save } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { problemLetter } from "@/features/arena/model";
import { chord, type StudioDocument, useStudio } from "@/features/management/problems/studio";
import { cn } from "@/lib/utils";

export type Crumb = { label: ReactNode; to: string };

/** Folds the tree away, or brings it back: a statement or a long script wants the width. */
const TreeToggle = () => {
    const { t } = useTranslation();
    const { tree } = useStudio();
    const label = t(
        tree.hidden ? "managementProblems.studio.showTree" : "managementProblems.studio.hideTree"
    );
    const Icon = tree.hidden ? PanelLeftOpen : PanelLeftClose;

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            aria-pressed={!tree.hidden}
            title={label}
            onClick={tree.toggle}
            className="text-muted-foreground hover:text-foreground -ml-1 hidden lg:inline-flex [&_svg]:size-3.5"
        >
            <Icon />
        </Button>
    );
};

/**
 * Head of the studio's editing area: where this page sits inside the problem (the tree is
 * collapsed on a phone, so the path has to be readable here too), its name and its actions.
 * It stays in view while a long page scrolls under it, so saving is never a scroll away.
 */
export const StudioHeader = ({
    crumbs = [],
    title,
    status,
    actions,
}: {
    /** Pages between the problem and this one. */
    crumbs?: Crumb[];
    title: ReactNode;
    /** Chips shown next to the title. */
    status?: ReactNode;
    actions?: ReactNode;
}) => {
    const { problem, index, base } = useStudio();

    return (
        <header
            className={cn(
                "bg-background z-10 flex flex-wrap items-end justify-between gap-x-4 gap-y-3",
                "lg:sticky lg:top-0 lg:-mx-2 lg:-mt-4 lg:-mb-2 lg:px-2 lg:pt-4 lg:pb-2",
                // what scrolls under the pinned header fades out instead of being cut off
                "after:from-background after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:hidden after:h-3 after:bg-gradient-to-b after:to-transparent lg:after:block"
            )}
        >
            <div className="flex min-w-0 flex-col gap-1">
                <nav className="eyebrow flex min-w-0 flex-wrap items-center gap-x-1.5">
                    <TreeToggle />
                    <Link to={base} className="hover:text-foreground max-w-56 truncate">
                        {index !== -1 && `${problemLetter(index)} · `}
                        {problem.title}
                    </Link>
                    {crumbs.map((crumb) => (
                        <Fragment key={crumb.to}>
                            <span aria-hidden>/</span>
                            <Link to={crumb.to} className="hover:text-foreground">
                                {crumb.label}
                            </Link>
                        </Fragment>
                    ))}
                </nav>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight break-words">{title}</h2>
                    {status}
                </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
    );
};

/** "Unsaved changes · Discard · Save ⌘S" for a studio form. */
export const SaveActions = ({
    document,
    saving,
    onDiscard,
}: {
    document: StudioDocument;
    saving: boolean;
    onDiscard: () => void;
}) => {
    const { t } = useTranslation();

    return (
        <>
            {document.dirty && (
                <>
                    <span className="text-partial flex items-center gap-1.5 text-xs font-medium">
                        <span className="bg-partial size-1.5 rounded-full" />
                        {t("managementProblems.draft.unsaved")}
                    </span>
                    <Button variant="ghost" size="sm" disabled={saving} onClick={onDiscard}>
                        {t("managementProblems.draft.discard")}
                    </Button>
                </>
            )}
            <Button
                size="sm"
                disabled={!document.dirty || saving}
                onClick={() => void document.save()}
            >
                <Save />
                {t("common.save")}
                <kbd className="hidden font-mono text-[10px] opacity-70 sm:inline">
                    {chord("s")}
                </kbd>
            </Button>
        </>
    );
};
