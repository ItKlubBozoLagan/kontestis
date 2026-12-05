import type { Contest } from "@kontestis/models";
import { type RefObject, useEffect } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { useOutletContext } from "react-router";

import type { VisibleProblem } from "@/api/problems";
import type { ProblemDraft } from "@/features/management/problems/problemDraft";
import type { Readiness } from "@/features/management/problems/readiness";
import type { ProblemView } from "@/features/management/problems/studioPaths";
import { isMac } from "@/hooks/useHotkeys";

/** A form the studio can save with ⌘S and must not silently lose on navigation. */
export type StudioDocument = {
    dirty: boolean;
    /** Resolves to whether everything was saved (false on a validation or server error). */
    save: () => Promise<boolean>;
};

/** Everything the pages of the problem studio share about the problem being authored. */
export type Studio = {
    contest: Contest;
    problem: VisibleProblem;
    /** Position in contest order (its letter); -1 while the contest's problems are loading. */
    index: number;
    /** The problem's studio root, `/management/:contestId/problems/:problemId`. */
    base: string;
    canEdit: boolean;
    readiness: Readiness | undefined;
    /**
     * The problem's draft: one form behind the statement, setup and solution views. It lives in
     * the layout, so unsaved edits survive a look at a cluster or a generator.
     */
    form: UseFormReturn<ProblemDraft>;
    draft: StudioDocument & {
        saving: boolean;
        /** Views holding unsaved edits. */
        dirtyViews: Set<ProblemView>;
        discard: () => void;
    };
    /** The form of the page in the outlet, while it has one (see {@link usePageDocument}). */
    page: RefObject<StudioDocument | null>;
    /** The tree beside the editing area: hidden to give a wide editor the whole window. */
    tree: { hidden: boolean; toggle: () => void };
    /** Navigates past the unsaved-changes guard, for when what was being edited is gone. */
    leave: (to: string) => void;
};

export const useStudio = () => useOutletContext<Studio>();

/** A modifier shortcut as it is written on the viewer's keyboard: "⌘S" or "Ctrl+S". */
export const chord = (key: string) => `${isMac() ? "⌘" : "Ctrl+"}${key.toUpperCase()}`;

/**
 * Hands the page's own form to the studio while the page is mounted: ⌘S saves it and leaving
 * with unsaved edits asks first.
 */
export const usePageDocument = (document: StudioDocument) => {
    const { page } = useStudio();

    useEffect(() => {
        page.current = document;

        return () => {
            page.current = null;
        };
    });
};

/**
 * Runs a react-hook-form submit and reports whether it went through, so callers (⌘S, the
 * unsaved-changes guard) can tell a saved form from one that failed validation.
 */
export const submitForm = async <T extends FieldValues>(
    form: UseFormReturn<T>,
    onValid: (values: T) => Promise<unknown>,
    onInvalid?: Parameters<UseFormReturn<T>["handleSubmit"]>[1]
) => {
    let saved = false;

    await form
        .handleSubmit(async (values) => {
            await onValid(values);
            saved = true;
        }, onInvalid)()
        // a failed request is toasted by the mutation cache; here it only means "not saved"
        .catch(() => undefined);

    return saved;
};
