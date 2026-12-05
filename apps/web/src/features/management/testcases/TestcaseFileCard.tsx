import type { Testcase } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import {
    Download,
    FileInput,
    FileOutput,
    FileUp,
    PenLine,
    Sparkles,
    Upload,
    Wand2,
} from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { getTestcaseFileUrl, problemQueries, useUploadTestcaseFile } from "@/api/problems";
import { Spinner } from "@/components/common/Spinner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudio } from "@/features/management/problems/studio";
import { cn } from "@/lib/utils";

/** Characters shown of a file; tests can be megabytes. */
const PREVIEW_LIMIT = 4000;
/** Files up to this size can be corrected in place instead of being typed again. */
const EDIT_LIMIT = 20_000;

type Side = "input" | "output";

const useFileText = (testcase: Testcase, type: Side, file: string | undefined) => {
    const { problem } = useStudio();
    const query = problemQueries.testcaseData(problem.id, testcase.cluster_id, testcase.id, type);

    return useQuery({
        ...query,
        // the file name changes on every upload, so it identifies the content
        queryKey: [...query.queryKey, file ?? ""],
        enabled: !!file,
        staleTime: Number.POSITIVE_INFINITY,
    });
};

const Preview = ({
    text,
    loading,
    missing,
}: {
    text: string | undefined;
    loading: boolean;
    /** What to say when there is nothing to show. */
    missing: string;
}) => {
    const { t } = useTranslation();

    if (loading) return <Skeleton className="h-32 w-full rounded-lg" />;

    if (text === undefined)
        return (
            <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                {missing}
            </p>
        );

    return (
        <div className="flex flex-col gap-1.5">
            <pre className="bg-muted/70 max-h-96 min-h-16 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre">
                {text.slice(0, PREVIEW_LIMIT)}
            </pre>
            <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                {t("managementProblems.testcase.size", {
                    lines: text.length === 0 ? 0 : text.trimEnd().split("\n").length,
                    characters: text.length,
                })}
                {text.length > PREVIEW_LIMIT &&
                    ` · ${t("managementProblems.testcase.previewTruncated", {
                        limit: PREVIEW_LIMIT,
                    })}`}
            </span>
        </div>
    );
};

const DropZone = ({
    dragging,
    uploading,
    onFile,
}: {
    dragging: boolean;
    uploading: boolean;
    onFile: (file: File) => void;
}) => {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);

    return (
        <div
            className={cn(
                "text-muted-foreground flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors",
                dragging && "border-primary bg-accent/60 text-foreground"
            )}
        >
            {uploading ? (
                <>
                    <Spinner className="size-4" />
                    {t("managementProblems.testcase.uploading")}
                </>
            ) : (
                <>
                    <Upload className="size-4" />
                    {t("managementProblems.testcase.drop")}
                    <button
                        type="button"
                        className="text-primary focus-visible:ring-ring rounded font-medium outline-none hover:underline focus-visible:ring-2"
                        onClick={() => input.current?.click()}
                    >
                        {t("managementProblems.testcase.browse")}
                    </button>
                </>
            )}
            <input
                ref={input}
                type="file"
                className="hidden"
                aria-hidden
                tabIndex={-1}
                onChange={(event) => {
                    const [selected] = event.target.files ?? [];

                    event.target.value = "";

                    if (selected) onFile(selected);
                }}
            />
        </div>
    );
};

/** What produces this side of the testcase, as the chip next to the card's title. */
const sourceOf = (testcase: Testcase, type: Side) => {
    if (type === "input")
        return testcase.input_type === "manual"
            ? ({ icon: FileUp, key: "manual" } as const)
            : ({ icon: Wand2, key: "generator" } as const);

    return testcase.output_type === "manual"
        ? ({ icon: FileUp, key: "manual" } as const)
        : ({ icon: Sparkles, key: "auto" } as const);
};

/**
 * One side of a testcase — its input or its expected output — as a file: what is in it, where
 * it comes from, and, when it is the author's to provide, every way of providing it (drop a
 * file anywhere on the card, pick one, or type it in).
 */
export const TestcaseFileCard = ({ testcase, type }: { testcase: Testcase; type: Side }) => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const [dragging, setDragging] = useState(false);
    const [draft, setDraft] = useState<string | null>(null);
    const upload = useUploadTestcaseFile(problem.id, testcase.cluster_id);

    const file = type === "input" ? testcase.input_file : testcase.output_file;
    const source = sourceOf(testcase, type);
    const manual = source.key === "manual";
    const uploadable = canEdit && manual;
    const { data: text, isPending, isError } = useFileText(testcase, type, file);
    const Icon = type === "input" ? FileInput : FileOutput;
    // a file the database names can still be gone from storage (partially imported data)
    const emptiness = file && isError ? "unreadable" : manual ? "noFile" : "notAvailable";

    const send = (blob: Blob) =>
        upload.mutate(
            { testcaseId: testcase.id, type, file: blob },
            {
                onSuccess: () => {
                    toast.success(t("managementProblems.testcase.uploaded"));
                    setDraft(null);
                },
            }
        );

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setDragging(false);

        const [dropped] = event.dataTransfer.files;

        if (dropped) send(dropped);
    };

    const download = async () => {
        const { url } = await getTestcaseFileUrl(
            problem.id,
            testcase.cluster_id,
            testcase.id,
            type
        );

        window.location.href = url;
    };

    return (
        <section
            className={cn(
                "panel flex min-w-0 flex-col overflow-hidden transition-shadow",
                dragging && "ring-primary ring-2"
            )}
            {...(uploadable && {
                onDragOver: (event: DragEvent) => {
                    event.preventDefault();
                    setDragging(true);
                },
                // moving over a child fires dragleave on the card as well
                onDragLeave: (event: DragEvent) =>
                    !event.currentTarget.contains(event.relatedTarget as Node | null) &&
                    setDragging(false),
                onDrop,
            })}
        >
            <header className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1.5 pr-2 pl-4">
                <h3 className="flex min-w-0 items-center gap-2">
                    <span className="eyebrow flex items-center gap-1.5">
                        <Icon className="size-3.5" />
                        {t(`managementProblems.testcase.${type}`)}
                    </span>
                    <span className="text-muted-foreground flex items-center gap-1 text-xs font-normal">
                        <source.icon className="size-3" />
                        {t(`managementProblems.types.${source.key}`)}
                    </span>
                </h3>
                <div className="flex items-center gap-0.5">
                    {file && (
                        <Button type="button" variant="ghost" size="xs" onClick={download}>
                            <Download />
                            {t("common.download")}
                        </Button>
                    )}
                    {uploadable && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                                setDraft(
                                    draft === null
                                        ? text !== undefined && text.length <= EDIT_LIMIT
                                            ? text
                                            : ""
                                        : null
                                )
                            }
                        >
                            <PenLine />
                            {draft === null
                                ? t("managementProblems.testcase.enterText")
                                : t("common.cancel")}
                        </Button>
                    )}
                </div>
            </header>
            <div className="flex flex-1 flex-col gap-3 p-4">
                {draft === null ? (
                    <Preview
                        text={isError ? undefined : text}
                        loading={!!file && isPending}
                        missing={t(`managementProblems.testcase.${emptiness}`)}
                    />
                ) : (
                    <>
                        <textarea
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            spellCheck={false}
                            autoFocus
                            aria-label={t(`managementProblems.testcase.${type}`)}
                            className="bg-background focus-visible:ring-ring max-h-96 min-h-40 w-full resize-y rounded-lg border p-3 font-mono text-xs leading-relaxed outline-none focus-visible:ring-2"
                        />
                        <Button
                            type="button"
                            size="sm"
                            className="self-end"
                            disabled={upload.isPending}
                            onClick={() => send(new Blob([draft], { type: "text/plain" }))}
                        >
                            {t("managementProblems.testcase.submitText")}
                        </Button>
                    </>
                )}
                {uploadable && draft === null && (
                    <DropZone dragging={dragging} uploading={upload.isPending} onFile={send} />
                )}
                {canEdit && !manual && (
                    <p className="text-muted-foreground text-xs">
                        {type === "input"
                            ? t("managementProblems.testcase.uploadDisabledInput")
                            : t("managementProblems.testcase.uploadDisabledOutput")}
                    </p>
                )}
            </div>
        </section>
    );
};
