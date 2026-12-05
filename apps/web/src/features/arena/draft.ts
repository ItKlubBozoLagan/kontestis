import type { EvaluationLanguage } from "@kontestis/models";

export type Draft = { language: EvaluationLanguage; code: string };

/** The backend rejects a submission whose base64 text is 64 000 characters or longer. */
export const ENCODED_LIMIT = 64_000;

/** Largest source, in bytes, that still fits: four base64 characters carry three bytes. */
export const MAX_SOURCE_BYTES = Math.floor((ENCODED_LIMIT - 1) / 4) * 3;

/** "46.8" for 47 997 bytes: sizes are always rounded down, so a shown size never overstates. */
export const kibibytes = (bytes: number) => (Math.floor(bytes / 102.4) / 10).toFixed(1);

/** "46.8 KiB" — the source size limit as contestants should read it. */
export const SOURCE_LIMIT_LABEL = `${kibibytes(MAX_SOURCE_BYTES)} KiB`;

const draftKey = (problemId: bigint | string) => `@kontestis/web/draft/${problemId}`;
const LAST_LANGUAGE_KEY = "@kontestis/web/last-language";
const LOAD_EVENT = "kontestis:load-draft";

export const readDraft = (problemId: bigint): Draft | null => {
    try {
        const raw = localStorage.getItem(draftKey(problemId));

        return raw ? (JSON.parse(raw) as Draft) : null;
    } catch {
        return null;
    }
};

export const writeDraft = (problemId: bigint, draft: Draft) => {
    if (draft.code.length === 0) localStorage.removeItem(draftKey(problemId));
    else localStorage.setItem(draftKey(problemId), JSON.stringify(draft));
};

export const lastLanguage = () =>
    (localStorage.getItem(LAST_LANGUAGE_KEY) as EvaluationLanguage | null) ?? "cpp";

export const rememberLanguage = (language: EvaluationLanguage) =>
    localStorage.setItem(LAST_LANGUAGE_KEY, language);

type LoadDetail = Draft & { problemId: string };

/** Hands code to the submit dock of a problem from elsewhere (e.g. "edit and resubmit"). */
export const loadIntoDock = (problemId: bigint, draft: Draft) => {
    writeDraft(problemId, draft);
    window.dispatchEvent(
        new CustomEvent<LoadDetail>(LOAD_EVENT, {
            detail: { ...draft, problemId: problemId.toString() },
        })
    );
};

export const onLoadIntoDock = (problemId: bigint, handler: (draft: Draft) => void) => {
    const listener = (event: Event) => {
        const { problemId: target, ...draft } = (event as CustomEvent<LoadDetail>).detail;

        if (target === problemId.toString()) handler(draft);
    };

    window.addEventListener(LOAD_EVENT, listener);

    return () => window.removeEventListener(LOAD_EVENT, listener);
};

/**
 * Cheap guess for pasted code. Contestants write in their own editor and paste here, so picking
 * the obvious language for them removes the most common wrong-language submission.
 */
export const guessLanguage = (code: string, current: EvaluationLanguage): EvaluationLanguage => {
    if (/^\s*#include\s*["<]/m.test(code)) return current === "c" ? "c" : "cpp";

    if (/\bpublic\s+static\s+void\s+main\b/.test(code)) return "java";

    if (/^\s*package\s+main\b/m.test(code)) return "go";

    if (/\bfn\s+main\s*\(\)/.test(code)) return "rust";

    if (
        /^\s*(def\s+\w+\(|import\s+\w+|from\s+\w+\s+import|print\()/m.test(code) &&
        !/;\s*$/m.test(code)
    )
        return "python";

    return current;
};

const SETTLE_EVENT = "kontestis:draft-submitted";

type SettleDetail = { problemId: string; code: string; seen: boolean };

/**
 * Called once the server has accepted `code` for a problem: forgets it as a stored draft and
 * tells a mounted dock of that problem to clear it. Returns whether such a dock was there —
 * when the contestant has already moved on it is not, and they deserve a word of confirmation.
 */
export const settleDraft = (problemId: bigint, code: string) => {
    const stored = readDraft(problemId);

    if (stored?.code === code) writeDraft(problemId, { ...stored, code: "" });

    const detail: SettleDetail = { problemId: problemId.toString(), code, seen: false };

    window.dispatchEvent(new CustomEvent<SettleDetail>(SETTLE_EVENT, { detail }));

    return detail.seen;
};

export const onDraftSettled = (problemId: bigint, handler: (code: string) => void) => {
    const listener = (event: Event) => {
        const { detail } = event as CustomEvent<SettleDetail>;

        if (detail.problemId !== problemId.toString()) return;

        detail.seen = true;
        handler(detail.code);
    };

    window.addEventListener(SETTLE_EVENT, listener);

    return () => window.removeEventListener(SETTLE_EVENT, listener);
};
