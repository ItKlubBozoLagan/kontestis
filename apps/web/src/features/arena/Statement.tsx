import "highlight.js/styles/github.css";

import { ALargeSmall, Check, Copy } from "lucide-react";
import { type ComponentProps, memo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { type ReaderFont, type ReaderSize, useReaderStore } from "@/stores/reader";

/** Code block with a copy button: sample inputs are copied far more often than they are read. */
const CopyablePre = ({ children, className, ...props }: ComponentProps<"pre">) => {
    const { t } = useTranslation();
    const ref = useRef<HTMLPreElement>(null);
    const [copied, setCopied] = useState(false);

    return (
        <div className="group/pre relative w-fit max-w-full min-w-72">
            <pre ref={ref} className={className} {...props}>
                {children}
            </pre>
            <button
                type="button"
                aria-label={t("common.copy")}
                onClick={() => {
                    void navigator.clipboard.writeText(ref.current?.textContent ?? "");
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1200);
                }}
                className={cn(
                    "bg-card text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-md border opacity-0 transition-opacity outline-none group-hover/pre:opacity-100 focus-visible:opacity-100 focus-visible:ring-2",
                    copied && "text-ok opacity-100"
                )}
            >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </button>
        </div>
    );
};

const components = { pre: CopyablePre };
const remarkPlugins = [remarkGfm, remarkMath];
const rehypePlugins = [rehypeKatex, rehypeHighlight];

/**
 * A problem statement, typeset for long reading (see `.reader` in index.css). Memoised: the
 * arena re-renders on every score/clock change and KaTeX is not cheap.
 */
export const Statement = memo(({ children }: { children: string }) => {
    const font = useReaderStore((state) => state.font);
    const size = useReaderStore((state) => state.size);

    return (
        <div
            data-font={font}
            data-size={size}
            className={cn(
                "reader prose prose-neutral dark:prose-invert max-w-none",
                "prose-headings:font-semibold prose-h1:text-[1.25em] prose-h2:mt-[1.6em] prose-h2:mb-[0.5em] prose-h2:text-[1.1em] prose-h3:text-[1em]",
                "prose-p:my-[0.8em] prose-hr:my-[1.6em] prose-hr:border-border",
                "prose-pre:bg-muted/70 prose-pre:text-foreground prose-pre:my-[0.8em] prose-pre:rounded-lg prose-pre:border prose-pre:font-mono prose-pre:text-[0.8em] prose-pre:leading-relaxed",
                "prose-code:font-mono prose-code:text-[0.85em] prose-code:before:content-none prose-code:after:content-none",
                "prose-img:mx-auto prose-img:rounded-lg prose-table:w-auto prose-table:font-sans prose-table:text-[0.85em]"
            )}
        >
            <ReactMarkdown
                remarkPlugins={remarkPlugins}
                rehypePlugins={rehypePlugins}
                components={components}
            >
                {children}
            </ReactMarkdown>
        </div>
    );
});

Statement.displayName = "Statement";

/** "Aa" popover: typeface and size of problem statements, remembered per browser. */
export const ReaderSettings = () => {
    const { t } = useTranslation();
    const { font, size, setFont, setSize } = useReaderStore();

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground size-8 shrink-0"
                    aria-label={t("arena.reader.title")}
                >
                    <ALargeSmall />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="flex w-56 flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                    <span className="eyebrow">{t("arena.reader.font")}</span>
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={font}
                        onValueChange={(value) => value && setFont(value as ReaderFont)}
                        className="w-full"
                    >
                        <ToggleGroupItem value="serif" className="flex-1 font-serif">
                            {t("arena.reader.serif")}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="sans" className="flex-1">
                            {t("arena.reader.sans")}
                        </ToggleGroupItem>
                    </ToggleGroup>
                </div>
                <div className="flex flex-col gap-1.5">
                    <span className="eyebrow">{t("arena.reader.size")}</span>
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={size}
                        onValueChange={(value) => value && setSize(value as ReaderSize)}
                        className="w-full"
                    >
                        <ToggleGroupItem value="s" className="flex-1 text-xs">
                            A
                        </ToggleGroupItem>
                        <ToggleGroupItem value="m" className="flex-1 text-sm">
                            A
                        </ToggleGroupItem>
                        <ToggleGroupItem value="l" className="flex-1 text-base">
                            A
                        </ToggleGroupItem>
                    </ToggleGroup>
                </div>
            </PopoverContent>
        </Popover>
    );
};
