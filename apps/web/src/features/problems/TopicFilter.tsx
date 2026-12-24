import { Check, ChevronDown, X } from "lucide-react";
import { type RefObject, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { matchesSearch } from "@/features/organisations/model";
import { cn } from "@/lib/utils";

type TopicFilterProps = {
    /** Every topic, with how many of the problems now listed have it. */
    counts: Map<string, number>;
    picked: string[];
    onChange: (picked: string[]) => void;
};

const without = (picked: string[], topic: string) => picked.filter((it) => it !== topic);

const TopicOptions = ({ counts, picked, onChange }: TopicFilterProps) => {
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    // Picking a topic changes every count. The order is settled when the list opens, so rows
    // don't move away under the pointer.
    const [order] = useState(() =>
        [...counts.entries()]
            .sort(
                ([a, countA], [b, countB]) =>
                    Number(picked.includes(b)) - Number(picked.includes(a)) ||
                    countB - countA ||
                    a.localeCompare(b)
            )
            .map(([topic]) => topic)
    );

    return (
        <Command
            loop
            label={t("archive.topics.label")}
            filter={(value, needle) => (matchesSearch(value, needle) ? 1 : 0)}
        >
            <CommandInput
                value={search}
                onValueChange={setSearch}
                placeholder={t("archive.topics.search")}
            />
            <CommandList className="max-h-[min(20rem,calc(var(--radix-popover-content-available-height)-3rem))]">
                <CommandEmpty>{t("archive.topics.empty")}</CommandEmpty>
                <CommandGroup>
                    {order.map((topic) => {
                        const active = picked.includes(topic);
                        const count = counts.get(topic) ?? 0;

                        return (
                            <CommandItem
                                key={topic}
                                value={topic}
                                aria-checked={active}
                                disabled={count === 0 && !active}
                                onSelect={() => {
                                    onChange(active ? without(picked, topic) : [...picked, topic]);
                                    setSearch("");
                                }}
                            >
                                <Check
                                    className={cn("text-primary", !active && "opacity-0")}
                                    aria-hidden
                                />
                                <span className="min-w-0 truncate">{topic}</span>
                                <span className="text-muted-foreground ml-auto font-mono text-xs tabular-nums">
                                    {count}
                                </span>
                            </CommandItem>
                        );
                    })}
                </CommandGroup>
            </CommandList>
        </Command>
    );
};

/**
 * Topic filter for the archive: a button opening a searchable list, because an organisation
 * easily collects dozens of topics. It stays open while topics are being picked, and topics
 * that would leave no problems can't be.
 */
export const TopicFilter = ({
    ref,
    ...props
}: TopicFilterProps & { ref: RefObject<HTMLButtonElement | null> }) => {
    const { t } = useTranslation();
    const { picked } = props;

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    ref={ref}
                    variant="outline"
                    size="sm"
                    aria-label={
                        picked.length > 0
                            ? t("archive.topics.picked", { count: picked.length })
                            : undefined
                    }
                    className="bg-card font-normal"
                >
                    {t("archive.topics.label")}
                    {picked.length > 0 && (
                        <span className="bg-primary text-primary-foreground flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 font-mono text-[11px] font-semibold tabular-nums">
                            {picked.length}
                        </span>
                    )}
                    <ChevronDown className="text-muted-foreground opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                aria-label={t("archive.topics.label")}
                align="end"
                collisionPadding={12}
                className="w-64 overflow-hidden rounded-xl p-0"
            >
                <TopicOptions {...props} />
            </PopoverContent>
        </Popover>
    );
};

/** The picked topics, each removable. `trigger` gets the focus once the last one is gone. */
export const PickedTopics = ({
    picked,
    onChange,
    trigger,
}: Omit<TopicFilterProps, "counts"> & { trigger: RefObject<HTMLButtonElement | null> }) => {
    const { t } = useTranslation();

    return (
        <ul className="contents">
            {picked.map((topic) => (
                <li key={topic} className="flex min-w-0">
                    <button
                        type="button"
                        aria-label={t("archive.topics.remove", { topic })}
                        onClick={(event) => {
                            const chip = event.currentTarget.parentElement;
                            const neighbour =
                                chip?.nextElementSibling ?? chip?.previousElementSibling;

                            (neighbour?.querySelector("button") ?? trigger.current)?.focus();
                            onChange(without(picked, topic));
                        }}
                        className="bg-accent text-accent-foreground hover:border-input flex h-7 min-w-0 items-center gap-1 rounded-full border pr-2 pl-2.5 text-xs font-medium transition-colors"
                    >
                        <span className="truncate">{topic}</span>
                        <X className="size-3 shrink-0 opacity-70" aria-hidden />
                    </button>
                </li>
            ))}
        </ul>
    );
};
