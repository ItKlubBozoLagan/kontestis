import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useBlocker } from "react-router";

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Studio } from "@/features/management/problems/studio";
import { isInside } from "@/features/management/problems/studioPaths";

/**
 * Keeps unsaved work from being lost. The problem's draft is safe anywhere inside the studio,
 * so it only guards the way out; the form of the page on screen guards every navigation. A
 * router allows a single blocker, which is why the pages do not guard themselves.
 */
export const UnsavedGuard = ({
    studio,
    bypass,
}: {
    studio: Studio;
    /** Set while a navigation must go through regardless (see `Studio.leave`). */
    bypass: { current: boolean };
}) => {
    const { t } = useTranslation();
    const { base, draft, page, problem } = studio;
    const [saving, setSaving] = useState(false);

    const blocker = useBlocker(({ currentLocation, nextLocation }) => {
        if (bypass.current || currentLocation.pathname === nextLocation.pathname) return false;

        return (
            (page.current?.dirty ?? false) ||
            (draft.dirty && !isInside(nextLocation.pathname, base))
        );
    });

    useBeforeUnload(
        useCallback(
            (event) => {
                if (draft.dirty || page.current?.dirty) event.preventDefault();
            },
            [draft.dirty, page]
        )
    );

    if (blocker.state !== "blocked") return null;

    const leavingStudio = !isInside(blocker.location.pathname, base);
    const pageDirty = page.current?.dirty ?? false;

    const saveAndContinue = async () => {
        setSaving(true);

        try {
            const pageSaved = !pageDirty || (await page.current?.save()) === true;
            const draftSaved = !leavingStudio || !draft.dirty || (await draft.save());

            if (pageSaved && draftSaved) blocker.proceed();
            else blocker.reset();
        } finally {
            setSaving(false);
        }
    };

    return (
        <AlertDialog open onOpenChange={(open) => !open && blocker.reset()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("managementProblems.guard.title")}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {leavingStudio && draft.dirty
                            ? t("managementProblems.guard.problem", { title: problem.title })
                            : t("managementProblems.guard.page")}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={saving}>
                        {t("managementProblems.guard.stay")}
                    </AlertDialogCancel>
                    <Button
                        variant="outline"
                        className="text-bad"
                        disabled={saving}
                        onClick={() => blocker.proceed()}
                    >
                        {t("managementProblems.guard.discard")}
                    </Button>
                    <Button disabled={saving} onClick={saveAndContinue}>
                        {t("managementProblems.guard.save")}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};
