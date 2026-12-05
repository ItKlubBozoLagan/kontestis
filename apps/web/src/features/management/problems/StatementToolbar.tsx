import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import {
    Bold,
    ChevronDown,
    Code,
    Heading2,
    Italic,
    Link2,
    List,
    ListOrdered,
    type LucideIcon,
    Sigma,
    SquareCode,
    Table,
} from "lucide-react";
import { Fragment, type KeyboardEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { pollingClusters } from "@/features/management/clusters/clusterQueries";
import {
    insertBlock,
    toggleLinePrefix,
    toggleWrap,
} from "@/features/management/problems/markdownEdit";
import { chord, useStudio } from "@/features/management/problems/studio";

type Command = (textarea: HTMLTextAreaElement, t: TFunction) => void;

type Tool = {
    id: "heading" | "bold" | "italic" | "code" | "math" | "bullets" | "numbers" | "link" | "fence";
    icon: LucideIcon;
    /** Letter pressed with ⌘/Ctrl while writing. */
    key?: string;
    run: Command;
};

/** Placeholder text typed over right after it is inserted. */
const sample = (t: TFunction, key: "bold" | "italic" | "code" | "link") =>
    t(`managementProblems.statement.samples.${key}`);

// grouped the way they are separated in the bar: inline, lines, blocks
const TOOLS: Tool[][] = [
    [
        {
            id: "heading",
            icon: Heading2,
            run: (textarea) => toggleLinePrefix(textarea, "## ", /^#{1,6} /),
        },
        {
            id: "bold",
            icon: Bold,
            key: "b",
            run: (textarea, t) => toggleWrap(textarea, "**", "**", sample(t, "bold")),
        },
        {
            id: "italic",
            icon: Italic,
            key: "i",
            run: (textarea, t) => toggleWrap(textarea, "*", "*", sample(t, "italic")),
        },
        {
            id: "code",
            icon: Code,
            key: "e",
            run: (textarea, t) => toggleWrap(textarea, "`", "`", sample(t, "code")),
        },
        {
            id: "math",
            icon: Sigma,
            run: (textarea) => toggleWrap(textarea, "$", "$", "n \\leq 10^5"),
        },
    ],
    [
        {
            id: "bullets",
            icon: List,
            run: (textarea) => toggleLinePrefix(textarea, "- ", /^\s*[*-] /),
        },
        {
            id: "numbers",
            icon: ListOrdered,
            run: (textarea) =>
                toggleLinePrefix(textarea, (index) => `${index + 1}. `, /^\s*\d+\. /),
        },
    ],
    [
        {
            id: "link",
            icon: Link2,
            run: (textarea, t) => toggleWrap(textarea, "[", "](https://)", sample(t, "link")),
        },
        {
            id: "fence",
            icon: SquareCode,
            run: (textarea) => {
                const selected = textarea.value.slice(
                    textarea.selectionStart,
                    textarea.selectionEnd
                );

                insertBlock(textarea, `\`\`\`\n${selected}\n\`\`\``, [4, 4 + selected.length]);
            },
        },
    ],
];

const SHORTCUTS = new Map(
    TOOLS.flat().flatMap((tool) => (tool.key ? [[tool.key, tool.run] as const] : []))
);

/**
 * ⌘B, ⌘I and ⌘E while writing the statement. Returns whether the key was a formatting
 * shortcut, so the caller can leave everything else (⌘S, ⌘K…) to the app.
 */
export const runStatementShortcut = (event: KeyboardEvent<HTMLTextAreaElement>, t: TFunction) => {
    const command =
        (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
            ? SHORTCUTS.get(event.key.toLowerCase())
            : undefined;

    if (!command) return false;

    event.preventDefault();
    command(event.currentTarget, t);

    return true;
};

const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;

type SnippetKey =
    | "example"
    | "scoringTable"
    | "table"
    | "input"
    | "output"
    | "scoring"
    | "subtask"
    | "points"
    | "constraints";

/** A two-column table to fill in; the first header cell is left selected. */
const table: Command = (textarea) =>
    insertBlock(
        textarea,
        [row(["A", "B"]), row(["---", "---"]), row(["1", "2"])].join("\n"),
        [2, 3]
    );

/**
 * "Insert ▾": the blocks every statement is built from. The scoring table is written from the
 * problem's clusters, so the subtasks contestants read about are the ones they are judged on.
 */
const InsertMenu = ({ run }: { run: (command: Command) => void }) => {
    const { t } = useTranslation();
    const { problem } = useStudio();
    const { data: clusters = [] } = useQuery(pollingClusters(problem.id));
    const snippet = (key: SnippetKey) => t(`managementProblems.statement.snippets.${key}`);

    const example: Command = (textarea) =>
        insertBlock(
            textarea,
            `#### ${snippet("input")}\n\n\`\`\`\n\n\`\`\`\n\n#### ${snippet(
                "output"
            )}\n\n\`\`\`\n\n\`\`\``
        );

    const scoring: Command = (textarea) => {
        const scored = clusters.filter((cluster) => !cluster.is_sample);
        const points = scored.length > 0 ? scored.map((cluster) => cluster.awarded_score) : [100];

        insertBlock(
            textarea,
            [
                `## ${snippet("scoring")}`,
                "",
                row([snippet("subtask"), snippet("points"), snippet("constraints")]),
                row([":-:", ":-:", "---"]),
                ...points.map((score, index) => row([index + 1, score, "$n \\leq 10^5$"])),
            ].join("\n")
        );
    };

    const items: { key: SnippetKey; icon: LucideIcon; command: Command }[] = [
        { key: "example", icon: SquareCode, command: example },
        { key: "scoringTable", icon: ListOrdered, command: scoring },
        { key: "table", icon: Table, command: table },
    ];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="text-muted-foreground hover:text-foreground h-7 shrink-0 px-2"
                >
                    {t("managementProblems.statement.insert")}
                    <ChevronDown />
                </Button>
            </DropdownMenuTrigger>
            {/* the editor takes its focus back itself, with the inserted block selected */}
            <DropdownMenuContent align="start" onCloseAutoFocus={(event) => event.preventDefault()}>
                {items.map((item) => (
                    <DropdownMenuItem key={item.key} onSelect={() => run(item.command)}>
                        <item.icon />
                        {snippet(item.key)}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

/**
 * Formatting bar of the statement editor. Statements are Markdown with LaTeX, which not every
 * teacher writes from memory: the bar types the syntax for them and doubles as a reminder of
 * what is possible.
 */
export const StatementToolbar = ({
    source,
}: {
    /** The statement's textarea. */
    source: RefObject<HTMLTextAreaElement | null>;
}) => {
    const { t } = useTranslation();

    const run = (command: Command) => {
        // after a menu has closed and given up its focus
        requestAnimationFrame(() => source.current && command(source.current, t));
    };

    return (
        <div
            role="toolbar"
            aria-label={t("managementProblems.statement.formatting")}
            className="flex h-9 shrink-0 items-center gap-0.5 overflow-x-auto border-b px-2"
        >
            {TOOLS.map((group, index) => (
                <Fragment key={group[0].id}>
                    {index > 0 && <span aria-hidden className="bg-border mx-1 h-4 w-px shrink-0" />}
                    {group.map((tool) => {
                        const label = t(`managementProblems.statement.tools.${tool.id}`);

                        return (
                            <Button
                                key={tool.id}
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={label}
                                title={tool.key ? `${label} (${chord(tool.key)})` : label}
                                className="text-muted-foreground hover:text-foreground size-7 shrink-0 [&_svg]:size-4"
                                // keeps the selection in the textarea while the button is pressed
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => source.current && tool.run(source.current, t)}
                            >
                                <tool.icon />
                            </Button>
                        );
                    })}
                </Fragment>
            ))}
            <span aria-hidden className="bg-border mx-1 h-4 w-px shrink-0" />
            <InsertMenu run={run} />
        </div>
    );
};
