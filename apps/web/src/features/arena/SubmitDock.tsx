import type { EvaluationLanguage, SubmissionByProblemResponse } from "@kontestis/models";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardPaste, CornerDownLeft, FileUp, LoaderCircle, PenLine, X } from "lucide-react";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import type { VisibleProblem } from "@/api/problems";
import { submissionQueries, useSubmitSolution } from "@/api/submissions";
import { CodeEditor } from "@/components/code/CodeEditor";
import { languageFromFilename, SUBMISSION_LANGUAGES } from "@/components/code/languages";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useArena } from "@/features/arena/context";
import {
    type Draft,
    guessLanguage,
    kibibytes,
    lastLanguage,
    MAX_SOURCE_BYTES,
    onDraftSettled,
    onLoadIntoDock,
    readDraft,
    rememberLanguage,
    settleDraft,
    SOURCE_LIMIT_LABEL,
    writeDraft,
} from "@/features/arena/draft";
import { useRunsStore } from "@/features/arena/runs";
import { RegisterButton } from "@/features/contests/RegisterButton";
import { modKey, useHotkeys } from "@/hooks/useHotkeys";
import { usePageDrop } from "@/hooks/usePageDrop";
import { decodeBase64, encodeBase64 } from "@/lib/base64";
import { scrollBehavior } from "@/lib/motion";
import { cn } from "@/lib/utils";

const lineCount = (code: string) => (code.length === 0 ? 0 : code.trimEnd().split("\n").length);

/**
 * The draft of one problem: persisted locally, filled by pasting or dropping anywhere on the
 * page, or handed over from a previous submission ("edit & resubmit").
 */
const useDraft = (problem: VisibleProblem, dock: RefObject<HTMLElement | null>) => {
    const { t } = useTranslation();
    const outputOnly = problem.evaluation_variant === "output-only";
    const [dragging, setDragging] = useState(false);
    const [flash, setFlash] = useState(false);
    const [received, setReceived] = useState("");
    const [draft, setDraft] = useState<Draft>(() => {
        const saved = readDraft(problem.id);

        if (outputOnly) return { language: "output-only", code: saved?.code ?? "" };

        return saved ?? { language: lastLanguage(), code: "" };
    });
    const latest = useRef(draft);

    latest.current = draft;

    // persist the draft so a refresh or a detour to another problem doesn't lose code
    useEffect(() => {
        const timeout = setTimeout(() => writeDraft(problem.id, draft), 300);

        return () => clearTimeout(timeout);
    }, [draft, problem.id]);

    // …and never lose the last keystrokes: switching problem is a single key press here
    useEffect(() => {
        const flush = () => writeDraft(problem.id, latest.current);

        window.addEventListener("pagehide", flush);

        return () => {
            window.removeEventListener("pagehide", flush);
            flush();
        };
    }, [problem.id]);

    // show where the code landed: ring the dock, say it for screen readers and — where the dock
    // sits below the statement (phones, portrait tablets) — bring it into view
    const receive = useCallback(
        (next: Draft) => {
            setDraft(next);
            setFlash(true);
            setReceived(
                t("arena.submit.received", {
                    count: lineCount(next.code),
                    language: t(`programmingLanguages.${next.language}`),
                })
            );
        },
        [t]
    );

    useEffect(() => {
        if (!flash) return;

        // after the editor has replaced the small paste target, so the Submit row is included
        const frame = requestAnimationFrame(() =>
            dock.current?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() })
        );
        const timeout = setTimeout(() => setFlash(false), 700);

        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timeout);
        };
    }, [flash, dock]);

    // the server accepted this code (possibly sent by an earlier instance of the dock): let go
    useEffect(
        () =>
            onDraftSettled(problem.id, (code) =>
                setDraft((current) => (current.code === code ? { ...current, code: "" } : current))
            ),
        [problem.id]
    );

    useEffect(() => onLoadIntoDock(problem.id, receive), [problem.id, receive]);

    const loadFile = useCallback(
        async (file: File) => {
            const detected = outputOnly ? undefined : languageFromFilename(file.name);

            receive({
                language:
                    detected && SUBMISSION_LANGUAGES.includes(detected)
                        ? detected
                        : latest.current.language,
                code: await file.text(),
            });
            toast.success(t("problems.individual.submit.loaded", { name: file.name }));
        },
        [outputOnly, receive, t]
    );

    const onPaste = useCallback(
        (text: string) => {
            const previous = latest.current.language;
            const language = outputOnly ? previous : guessLanguage(text, previous);

            receive({ language, code: text });

            if (language !== previous)
                toast.info(
                    t("problems.individual.submit.detected", {
                        language: t(`programmingLanguages.${language}`),
                    })
                );
        },
        [outputOnly, receive, t]
    );

    usePageDrop({ onText: onPaste, onFile: loadFile, onDragging: setDragging });

    return { draft, setDraft, loadFile, dragging, flash, received, outputOnly };
};

/** The empty dock: says what to do. Pasting and dropping work on the whole page, not just here. */
const DropZone = ({ dragging, outputOnly }: { dragging: boolean; outputOnly: boolean }) => {
    const { t } = useTranslation();
    const Icon = dragging ? FileUp : ClipboardPaste;
    const title = dragging
        ? t("problems.individual.submit.dropHere")
        : t(outputOnly ? "arena.submit.pasteOutput" : "arena.submit.paste");

    return (
        <div className="dot-grid flex w-full flex-col items-center gap-2 px-4 py-7 text-center">
            <span className="bg-card text-muted-foreground flex size-11 items-center justify-center rounded-xl border">
                <Icon className="size-5" />
            </span>
            <span className="text-base font-semibold">{title}</span>
            <span className="text-muted-foreground flex flex-wrap items-center justify-center gap-1.5 text-xs">
                <kbd className="kbd">{modKey()}</kbd>
                <kbd className="kbd">V</kbd>
                {t("arena.submit.anywhere")}
            </span>
        </div>
    );
};

const LanguagePicker = ({
    value,
    onChange,
}: {
    value: EvaluationLanguage;
    onChange: (language: EvaluationLanguage) => void;
}) => {
    const { t } = useTranslation();

    return (
        <Select value={value} onValueChange={(next) => onChange(next as EvaluationLanguage)}>
            <SelectTrigger
                size="sm"
                className="h-8 gap-1.5 font-medium"
                aria-label={t("problems.individual.submit.language")}
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {SUBMISSION_LANGUAGES.map((language) => (
                    <SelectItem key={language} value={language}>
                        {t(`programmingLanguages.${language}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
};

/** Strip above the editor: what is loaded, how big it is, and a way to throw it away. */
const EditorHeader = ({
    code,
    outputOnly,
    tooLarge,
    onClear,
}: {
    code: string;
    outputOnly: boolean;
    tooLarge: boolean;
    onClear: () => void;
}) => {
    const { t } = useTranslation();

    return (
        <div className="flex items-center gap-2 border-b py-1.5 pr-1.5 pl-3">
            <span className="eyebrow">
                {t(outputOnly ? "problems.individual.submit.output" : "arena.submit.ready")}
            </span>
            <span
                className={cn(
                    "text-muted-foreground ml-auto font-mono text-xs tabular-nums",
                    tooLarge && "text-bad font-semibold"
                )}
            >
                {t("arena.submit.lines", { count: lineCount(code) })}
                {" · "}
                {kibibytes(new Blob([code]).size)} KiB
            </span>
            <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={t("problems.individual.submit.clear")}
                onClick={onClear}
            >
                <X />
            </Button>
        </div>
    );
};

const IconAction = ({
    label,
    icon: Icon,
    disabled,
    onClick,
}: {
    label: string;
    icon: typeof FileUp;
    disabled: boolean;
    onClick: () => void;
}) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground size-8"
                aria-label={label}
                disabled={disabled}
                onClick={onClick}
            >
                <Icon />
            </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
    </Tooltip>
);

type Gate = { blocked: boolean; note?: string; register?: boolean };

/**
 * Whether a submission can be sent right now and what the contestant should know first: the
 * contest has not started, it is over (practice), or they are not registered — which in an exam
 * would produce work that can never be chosen as a final submission, so it is blocked there.
 */
const useSubmitGate = (): Gate => {
    const { t } = useTranslation();
    const { contest, phase, access } = useArena();

    if (phase === "upcoming")
        return {
            blocked: !access.canViewPrivate,
            note: t("problems.individual.submit.upcomingHint"),
        };

    if (phase === "finished")
        return {
            blocked: false,
            note: t(contest.exam ? "problems.exam.finishedHint" : "arena.submit.practice"),
        };

    if (!access.isRegistered && !access.canViewPrivate)
        return {
            blocked: contest.exam,
            note: t(contest.exam ? "arena.submit.registerExam" : "arena.submit.registerFirst"),
            register: true,
        };

    return { blocked: false };
};

/**
 * Submitting, built around how contestants actually work: the solution lives in their own
 * editor, so the whole page is a paste and drop target. Paste → language is detected → the
 * code is shown for a sanity check → Ctrl+Enter sends it. No field has to be focused first.
 */
export const SubmitDock = ({ problem }: { problem: VisibleProblem }) => {
    const { t } = useTranslation();
    const { contest } = useArena();
    const user = useCurrentUser();
    const queryClient = useQueryClient();
    const dock = useRef<HTMLElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const problemKey = problem.id.toString();
    const submit = useSubmitSolution(problem.id, (submission, sent) => {
        // Deliberately free of component state: by the time the server answers, the contestant
        // may be on the next problem and this dock gone.
        queryClient.setQueryData(submissionQueries.byProblem(problem.id).queryKey, (runs = []) =>
            runs.some((run) => run.id === submission)
                ? runs
                : [
                      {
                          ...sent,
                          id: submission,
                          user_id: user.id,
                          created_at: new Date(),
                          completed: false,
                      } as SubmissionByProblemResponse,
                      ...runs,
                  ]
        );
        useRunsStore.getState().track(problemKey, submission.toString());

        if (!settleDraft(problem.id, decodeBase64(sent.code)))
            toast.info(t("arena.submit.sent", { title: problem.title }));
    });
    const { draft, setDraft, loadFile, dragging, flash, received, outputOnly } = useDraft(
        problem,
        dock
    );
    const [writing, setWriting] = useState(false);
    const gate = useSubmitGate();

    const hasCode = draft.code.trim().length > 0;
    const tooLarge = !outputOnly && new Blob([draft.code]).size > MAX_SOURCE_BYTES;
    const showEditor = draft.code.length > 0 || writing;
    const tooLargeNote = t("problems.individual.submit.tooLarge", { limit: SOURCE_LIMIT_LABEL });

    const clear = () => {
        setDraft((previous) => ({ ...previous, code: "" }));
        setWriting(false);
    };

    const doSubmit = () => {
        if (gate.blocked || submit.isPending) return;

        if (!hasCode) return toast.error(t("problems.individual.submit.empty"));

        if (tooLarge) return toast.error(tooLargeNote);

        // what follows a successful send lives in `useSubmitSolution` above, so it survives unmount
        submit.mutate(
            { language: draft.language, code: encodeBase64(draft.code) },
            { onSuccess: () => setWriting(false) }
        );
    };

    useHotkeys({
        "mod+enter": (event) => {
            // a dialog or sheet on top (run inspector, palette) owns the keyboard
            if (event.target instanceof HTMLElement && event.target.closest("[role=dialog]"))
                return;

            event.preventDefault();
            doSubmit();
        },
    });

    return (
        <section
            ref={dock}
            aria-label={t("problems.individual.submit.title")}
            className={cn(
                "panel scroll-my-4 overflow-hidden transition-shadow",
                dragging && "ring-primary ring-2",
                flash && "ring-ok ring-2"
            )}
        >
            <p role="status" className="sr-only">
                {received}
            </p>
            <input
                ref={fileInput}
                type="file"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                    const file = event.target.files?.[0];

                    if (file) void loadFile(file);

                    event.target.value = "";
                }}
            />
            {showEditor ? (
                <>
                    <EditorHeader
                        code={draft.code}
                        outputOnly={outputOnly}
                        tooLarge={tooLarge}
                        onClear={clear}
                    />
                    <CodeEditor
                        value={draft.code}
                        onChange={(code) => setDraft((previous) => ({ ...previous, code }))}
                        onSubmit={doSubmit}
                        language={outputOnly ? "plain" : draft.language}
                        indentWithTab={false}
                        minHeight="120px"
                        maxHeight="min(38vh, 320px)"
                        className="rounded-none border-0 text-[13px]"
                    />
                </>
            ) : (
                <DropZone dragging={dragging} outputOnly={outputOnly} />
            )}
            {outputOnly && (
                <p className="text-muted-foreground border-t px-3 py-1.5 text-xs">
                    {t("arena.submit.outputOnlyHint")}
                </p>
            )}
            <div className="flex items-center gap-1.5 border-t p-2">
                {!outputOnly && (
                    <LanguagePicker
                        value={draft.language}
                        onChange={(language) => {
                            rememberLanguage(language);
                            setDraft((previous) => ({ ...previous, language }));
                        }}
                    />
                )}
                <IconAction
                    label={t("arena.submit.upload")}
                    icon={FileUp}
                    disabled={gate.blocked}
                    onClick={() => fileInput.current?.click()}
                />
                {!showEditor && (
                    <IconAction
                        label={t("arena.submit.write")}
                        icon={PenLine}
                        disabled={gate.blocked}
                        onClick={() => setWriting(true)}
                    />
                )}
                <Button
                    size="sm"
                    className="ml-auto h-8 gap-2"
                    disabled={gate.blocked || !hasCode || submit.isPending || tooLarge}
                    onClick={doSubmit}
                >
                    {submit.isPending && <LoaderCircle className="animate-spin" />}
                    {t("problems.individual.submit.submit")}
                    <span className="hidden items-center gap-0.5 opacity-70 sm:flex">
                        <span className="text-[11px]">{modKey()}</span>
                        <CornerDownLeft className="size-3" />
                    </span>
                </Button>
            </div>
            {(tooLarge || gate.note) && (
                <div
                    className={cn(
                        "bg-muted/50 flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-xs",
                        tooLarge ? "text-bad" : "text-muted-foreground",
                        gate.register && "text-foreground bg-partial/12"
                    )}
                >
                    <span className="min-w-0 flex-1">{tooLarge ? tooLargeNote : gate.note}</span>
                    {gate.register && !tooLarge && <RegisterButton contest={contest} />}
                </div>
            )}
        </section>
    );
};
