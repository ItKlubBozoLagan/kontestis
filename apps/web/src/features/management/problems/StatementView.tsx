import {
    Clock3,
    Code2,
    Columns2,
    Cpu,
    Eye,
    type LucideIcon,
    MemoryStick,
    PenLine,
} from "lucide-react";
import { type UIEvent, useDeferredValue, useRef, useState } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TagBadge } from "@/components/badges/TagBadge";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { SOURCE_LIMIT_LABEL } from "@/features/arena/draft";
import { problemLetter } from "@/features/arena/model";
import { ReaderSettings, Statement } from "@/features/arena/Statement";
import {
    runStatementShortcut,
    StatementToolbar,
} from "@/features/management/problems/StatementToolbar";
import { useStudio } from "@/features/management/problems/studio";
import { SaveActions, StudioHeader } from "@/features/management/problems/StudioHeader";
import { useFillHeight, useMediaQuery, WIDE } from "@/features/management/shared/viewport";
import { cn } from "@/lib/utils";

type Mode = "write" | "split" | "preview";

const modes: { mode: Mode; icon: LucideIcon; className?: string }[] = [
    { mode: "write", icon: PenLine },
    // side by side needs the width of a desktop; below it "split" falls back to writing
    { mode: "split", icon: Columns2, className: "hidden lg:flex" },
    { mode: "preview", icon: Eye },
];

const ModeSwitch = ({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) => {
    const { t } = useTranslation();

    return (
        <div
            role="group"
            aria-label={t("managementProblems.statement.layout")}
            className="bg-card flex h-8 items-center gap-0.5 rounded-lg border p-0.5"
        >
            {modes.map((option) => (
                <button
                    key={option.mode}
                    type="button"
                    aria-pressed={mode === option.mode}
                    onClick={() => onChange(option.mode)}
                    className={cn(
                        "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex h-full items-center gap-1.5 rounded-md px-2 text-xs font-medium outline-none focus-visible:ring-2",
                        "aria-pressed:bg-secondary aria-pressed:text-foreground",
                        option.mode === "write" &&
                            mode === "split" &&
                            "max-lg:bg-secondary max-lg:text-foreground",
                        option.className
                    )}
                >
                    <option.icon className="size-3.5" />
                    {t(`managementProblems.statement.modes.${option.mode}`)}
                </button>
            ))}
        </div>
    );
};

/** The statement exactly as a contestant gets it: same header, same reader, same typography. */
const ContestantPreview = ({ description }: { description: string }) => {
    const { t } = useTranslation();
    const { form, index } = useStudio();
    const [title, time, memory, variant, tags] = useWatch({
        control: form.control,
        name: [
            "title",
            "time_limit_millis",
            "memory_limit_megabytes",
            "evaluation_variant",
            "tags",
        ],
    });

    return (
        <article className="mx-auto flex max-w-[52rem] flex-col gap-6 px-5 py-6 sm:px-8">
            <header className="flex items-start gap-3.5">
                {index !== -1 && (
                    <span className="bg-secondary flex size-10 shrink-0 items-center justify-center rounded-xl font-mono text-lg font-semibold">
                        {problemLetter(index)}
                    </span>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <h3
                        className={cn(
                            "text-2xl leading-tight font-semibold tracking-tight break-words sm:text-[1.75rem]",
                            !title.trim() && "text-muted-foreground/60"
                        )}
                    >
                        {title.trim() || t("managementProblems.statement.untitled")}
                    </h3>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs">
                        <span className="flex items-center gap-1.5">
                            <Clock3 className="size-3.5" />
                            {Number.isNaN(time) ? "–" : time} ms
                        </span>
                        <span className="flex items-center gap-1.5">
                            <MemoryStick className="size-3.5" />
                            {Number.isNaN(memory) ? "–" : memory} MiB
                        </span>
                        <span className="flex items-center gap-1.5">
                            <Code2 className="size-3.5" />
                            {SOURCE_LIMIT_LABEL}
                        </span>
                        {variant !== "plain" && (
                            <span className="flex items-center gap-1.5">
                                <Cpu className="size-3.5" />
                                {t(`evaluationVariants.${variant}`)}
                            </span>
                        )}
                        {tags.length > 0 && (
                            <span className="flex flex-wrap gap-1">
                                {tags.map((tag) => (
                                    <TagBadge key={tag} tag={tag} />
                                ))}
                            </span>
                        )}
                    </div>
                </div>
            </header>
            {description.trim() ? (
                <Statement>{description}</Statement>
            ) : (
                <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-10 text-center text-sm">
                    {t("managementProblems.statement.emptyPreview")}
                </p>
            )}
        </article>
    );
};

/**
 * The statement editor: Markdown source next to the page contestants will read, rendered by
 * the arena's own reader — what the author sees is what the contest gets. Both panes fill the
 * window and scroll on their own, with the preview following the source.
 */
export const StatementView = () => {
    const { t } = useTranslation();
    const { form, draft, canEdit } = useStudio();
    const [mode, setMode] = useState<Mode>("split");
    const description = useWatch({ control: form.control, name: "description" });
    // typesetting (KaTeX, highlighting) lags behind the keyboard instead of blocking it
    const preview = useDeferredValue(description);
    const source = useRef<HTMLTextAreaElement | null>(null);
    const previewPane = useRef<HTMLDivElement>(null);
    // two panes scrolling on their own need a definite height; a phone lets the page scroll
    const panel = useFillHeight<HTMLDivElement>(useMediaQuery(WIDE), 420);
    const words = description.trim().split(/\s+/).filter(Boolean).length;

    const followSource = (event: UIEvent<HTMLTextAreaElement>) => {
        const source = event.currentTarget;
        const target = previewPane.current;

        if (!target) return;

        const ratio = source.scrollTop / Math.max(1, source.scrollHeight - source.clientHeight);

        target.scrollTop = ratio * (target.scrollHeight - target.clientHeight);
    };

    return (
        <div className="flex flex-col gap-4">
            <StudioHeader
                title={t("managementProblems.views.statement")}
                actions={
                    <>
                        <ModeSwitch mode={mode} onChange={setMode} />
                        {canEdit && (
                            <SaveActions
                                document={draft}
                                saving={draft.saving}
                                onDiscard={draft.discard}
                            />
                        )}
                    </>
                }
            />
            <div
                ref={panel.ref}
                style={{ height: panel.height }}
                className={cn(
                    "panel grid overflow-hidden lg:grid-rows-[minmax(0,1fr)]",
                    mode === "split" && "lg:grid-cols-2 lg:divide-x"
                )}
            >
                <div className={cn("min-h-0 flex-col", mode === "preview" ? "hidden" : "flex")}>
                    <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                            <FormItem className="gap-1 border-b px-4 py-3">
                                <FormLabel className="eyebrow">
                                    {t("managementProblems.statement.name")}
                                </FormLabel>
                                <FormControl>
                                    <input
                                        {...field}
                                        readOnly={!canEdit}
                                        autoComplete="off"
                                        placeholder={t("managementProblems.statement.untitled")}
                                        className="placeholder:text-muted-foreground/60 w-full bg-transparent text-lg font-semibold tracking-tight outline-none"
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    {canEdit && <StatementToolbar source={source} />}
                    <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                            <FormItem className="flex min-h-0 flex-col gap-0 lg:flex-1">
                                <FormLabel className="sr-only">
                                    {t("managementProblems.views.statement")}
                                </FormLabel>
                                <FormControl>
                                    <textarea
                                        {...field}
                                        ref={(node) => {
                                            field.ref(node);
                                            source.current = node;
                                        }}
                                        readOnly={!canEdit}
                                        spellCheck={false}
                                        onScroll={followSource}
                                        onKeyDown={
                                            canEdit
                                                ? (event) => runStatementShortcut(event, t)
                                                : undefined
                                        }
                                        placeholder={t("managementProblems.statement.placeholder")}
                                        className="placeholder:text-muted-foreground/60 h-[60svh] w-full resize-none bg-transparent px-4 py-3 font-mono text-[13px] leading-relaxed outline-none lg:h-auto lg:min-h-0 lg:flex-1"
                                    />
                                </FormControl>
                            </FormItem>
                        )}
                    />
                    <footer className="text-muted-foreground flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-4 py-1.5 text-xs">
                        <span>{t("managementProblems.statement.syntax")}</span>
                        {canEdit && words === 0 ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                    form.setValue(
                                        "description",
                                        t("managementProblems.statement.template"),
                                        { shouldDirty: true }
                                    )
                                }
                            >
                                {t("managementProblems.statement.useTemplate")}
                            </Button>
                        ) : (
                            <span className="font-mono tabular-nums">
                                {t("managementProblems.statement.words", { count: words })}
                            </span>
                        )}
                    </footer>
                </div>
                <div
                    className={cn(
                        "min-h-0 flex-col",
                        mode === "write" ? "hidden" : mode === "split" ? "hidden lg:flex" : "flex"
                    )}
                >
                    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b pr-1.5 pl-4">
                        <span className="eyebrow flex items-center gap-1.5">
                            <Eye className="size-3.5" />
                            {t("managementProblems.statement.contestantView")}
                        </span>
                        <ReaderSettings />
                    </div>
                    <div ref={previewPane} className="min-h-0 flex-1 overflow-y-auto">
                        <ContestantPreview description={preview} />
                    </div>
                </div>
            </div>
        </div>
    );
};
