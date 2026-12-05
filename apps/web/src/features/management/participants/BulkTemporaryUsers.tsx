import type { Contest } from "@kontestis/models";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Copy, Download, KeyRound, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useBlocker } from "react-router";
import { toast } from "sonner";

import { useBulkCreateTemporaryUsers } from "@/api/auth";
import { contestQueries, saveBlob } from "@/api/contests";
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
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Created = { name: string; username: string; password: string };

// written via the code point to keep both prettier and the double-quote lint rule happy
const QUOTE = String.fromCodePoint(34);

const csvField = (value: string) =>
    /[\n",]/.test(value) ? QUOTE + value.replaceAll(QUOTE, QUOTE + QUOTE) + QUOTE : value;

const toCsv = (accounts: Created[]) =>
    [["Name", "Username", "Password"], ...accounts.map((it) => [it.name, it.username, it.password])]
        .map((row) => row.map(csvField).join(","))
        .join("\n");

/** The prefix as the backend keeps it: lower case, letters and digits only. */
const cleanPrefix = (prefix: string) => prefix.toLowerCase().replace(/[^\da-z]/g, "");

const plain = (value: string) =>
    value
        .normalize("NFD")
        .replace(/[\u0300-\u036F]/g, "")
        .toLowerCase()
        .replace(/[^a-z]/g, "");

/** The login a name gets, `<prefix>_<initial><surname>`, so the organiser sees it coming. */
const exampleUsername = (prefix: string, name: string) => {
    const parts = name.trim().split(/\s+/);
    const first = plain(parts[0]);

    return `${cleanPrefix(prefix)}_${
        parts.length > 1 ? first.charAt(0) + plain(parts[parts.length - 1]) : first
    }`;
};

/** Other contests the new accounts should also be let into. */
const ExtraContests = ({
    contest,
    value,
    onChange,
}: {
    contest: Contest;
    value: string[];
    onChange: (value: string[]) => void;
}) => {
    const { t } = useTranslation();
    const { data: contests = [] } = useQuery(contestQueries.all());
    const others = contests.filter((it) => it.id !== contest.id);

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="justify-between font-normal">
                    <span className="truncate">
                        {value.length === 0
                            ? t("common.none")
                            : others
                                  .filter((it) => value.includes(it.id.toString()))
                                  .map((it) => it.name)
                                  .join(", ")}
                    </span>
                    <ChevronsUpDown className="opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="start">
                <Command>
                    <CommandInput placeholder={t("common.search")} />
                    <CommandList>
                        <CommandEmpty>{t("common.noResults")}</CommandEmpty>
                        <CommandGroup>
                            {others.map((other) => {
                                const id = other.id.toString();
                                const selected = value.includes(id);

                                return (
                                    <CommandItem
                                        key={id}
                                        value={`${other.name} ${id}`}
                                        onSelect={() =>
                                            onChange(
                                                selected
                                                    ? value.filter((it) => it !== id)
                                                    : [...value, id]
                                            )
                                        }
                                    >
                                        <Check className={cn(!selected && "opacity-0")} />
                                        <span className="truncate">{other.name}</span>
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
};

const CreateForm = ({
    contest,
    onCreated,
}: {
    contest: Contest;
    onCreated: (accounts: Created[]) => void;
}) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const bulk = useBulkCreateTemporaryUsers();
    const [prefix, setPrefix] = useState("");
    const [names, setNames] = useState("");
    const [extra, setExtra] = useState<string[]>([]);

    const nameList = names
        .split("\n")
        .map((name) => name.trim())
        .filter(Boolean);
    const ready = nameList.length > 0 && cleanPrefix(prefix) !== "";
    const example = exampleUsername(
        prefix || t("management.participants.bulk.prefixPlaceholder"),
        nameList[0] ?? t("management.participants.bulk.namesPlaceholder").split("\n")[0]
    );

    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();

                if (!ready) return;

                bulk.mutate(
                    {
                        names: nameList,
                        prefix: prefix.trim(),
                        contest_ids: [contest.id.toString(), ...extra],
                    },
                    {
                        onSuccess: (created) => {
                            void queryClient.invalidateQueries({ queryKey: ["contests"] });
                            setNames("");
                            toast.success(
                                t("management.participants.bulk.created", {
                                    count: created.length,
                                })
                            );
                            onCreated(created);
                        },
                    }
                );
            }}
        >
            <div className="flex flex-col gap-2">
                <Label htmlFor="bulk-names" className="justify-between">
                    {t("management.participants.bulk.names")}
                    <span className="text-muted-foreground font-mono text-xs tabular-nums">
                        {nameList.length}
                    </span>
                </Label>
                <Textarea
                    id="bulk-names"
                    value={names}
                    onChange={(event) => setNames(event.target.value)}
                    placeholder={t("management.participants.bulk.namesPlaceholder")}
                    className="min-h-48 font-mono"
                />
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="bulk-prefix">{t("management.participants.bulk.prefix")}</Label>
                <Input
                    id="bulk-prefix"
                    value={prefix}
                    onChange={(event) => setPrefix(event.target.value)}
                    placeholder={t("management.participants.bulk.prefixPlaceholder")}
                    className="font-mono"
                />
                <p className="text-muted-foreground text-xs">
                    {t("management.participants.bulk.prefixHint")}{" "}
                    <code className="text-foreground font-mono">{example}</code>
                </p>
            </div>
            <div className="flex flex-col gap-2">
                <Label>{t("management.participants.bulk.extraContests")}</Label>
                <ExtraContests contest={contest} value={extra} onChange={setExtra} />
            </div>
            <Button type="submit" disabled={bulk.isPending || !ready}>
                <Plus />
                {t("management.participants.bulk.submit")}
                {nameList.length > 0 && (
                    <span className="font-mono tabular-nums opacity-80">{nameList.length}</span>
                )}
            </Button>
        </form>
    );
};

const downloadCsv = (contest: Contest, accounts: Created[]) =>
    saveBlob(
        new Blob([toCsv(accounts)], { type: "text/csv" }),
        `temporary_users_${contest.name.replace(/[^\dA-Za-z]/g, "_")}.csv`
    );

/** The only moment the passwords exist: everything here is about getting them off the screen. */
const Credentials = ({
    contest,
    accounts,
    onSaved,
    onMore,
}: {
    contest: Contest;
    accounts: Created[];
    onSaved: () => void;
    onMore: () => void;
}) => {
    const { t } = useTranslation();

    const download = () => {
        downloadCsv(contest, accounts);
        onSaved();
    };

    // tab separated, so it pastes straight into a spreadsheet
    const copy = () =>
        navigator.clipboard
            .writeText(
                accounts.map((it) => [it.name, it.username, it.password].join("\t")).join("\n")
            )
            .then(() => {
                toast.success(t("common.copied"));
                onSaved();
            });

    return (
        <div className="flex flex-col gap-4">
            <p className="border-partial/40 bg-partial/12 flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
                <TriangleAlert className="text-partial mt-0.5 size-4 shrink-0" />
                {t("management.participants.bulk.once")}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={download}>
                    <Download />
                    {t("management.participants.bulk.download")}
                </Button>
                <Button variant="outline" onClick={copy}>
                    <Copy />
                    {t("management.participants.bulk.copyAll")}
                </Button>
                <Button variant="ghost" className="ml-auto" onClick={onMore}>
                    <Plus />
                    {t("management.participants.bulk.more")}
                </Button>
            </div>
            <ol className="panel divide-y overflow-hidden">
                {accounts.map((account) => (
                    <li
                        key={account.username}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-3 py-2"
                    >
                        <span className="truncate text-sm font-medium">{account.name}</span>
                        <span className="row-span-2 font-mono text-sm font-semibold tracking-wide select-all">
                            {account.password}
                        </span>
                        <span className="text-muted-foreground truncate font-mono text-xs select-all">
                            {account.username}
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
};

/**
 * State of the temporary-accounts flow. It lives in the page rather than next to the button
 * that opens it: the passwords exist only in this state, so it must survive whatever happens
 * to the button (the "ways in" panel changes shape when the contest ends).
 */
export const useTemporaryAccounts = () => {
    const [open, setOpen] = useState(false);
    const [accounts, setAccounts] = useState<Created[]>([]);
    const [creating, setCreating] = useState(true);
    const [saved, setSaved] = useState(true);
    const opener = useRef<HTMLButtonElement | null>(null);

    return {
        open,
        setOpen,
        accounts,
        creating,
        setCreating,
        /** Passwords were created and neither downloaded nor copied yet. */
        unsaved: !saved && accounts.length > 0,
        markSaved: () => setSaved(true),
        add: (created: Created[]) => {
            setAccounts((previous) => [...previous, ...created]);
            setCreating(false);
            setSaved(false);
        },
        opener,
    };
};

export type TemporaryAccounts = ReturnType<typeof useTemporaryAccounts>;

/** Opens the temporary-accounts sheet; carries a count while passwords are waiting to be saved. */
export const TemporaryAccountsButton = ({
    flow,
    label,
    className,
}: {
    flow: TemporaryAccounts;
    /** What the button says while there is nothing to show yet; defaults to the flow's name. */
    label?: string;
    className?: string;
}) => {
    const { t } = useTranslation();

    return (
        <Button
            variant="outline"
            size="sm"
            className={className}
            onClick={(event) => {
                flow.opener.current = event.currentTarget;
                flow.setOpen(true);
            }}
        >
            <KeyRound />
            {flow.accounts.length > 0
                ? t("management.participants.bulk.show")
                : label ?? t("management.participants.bulk.open")}
            {flow.unsaved && (
                <span className="bg-partial text-background rounded-full px-1.5 font-mono text-[10px] font-bold">
                    {flow.accounts.length}
                </span>
            )}
        </Button>
    );
};

/**
 * Stops the organiser from walking away from passwords that can never be shown again: leaving
 * the page (or closing the tab) while they are neither downloaded nor copied asks first.
 */
const UnsavedPasswordsGuard = ({
    contest,
    flow,
}: {
    contest: Contest;
    flow: TemporaryAccounts;
}) => {
    const { t } = useTranslation();
    const { unsaved, accounts } = flow;
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            unsaved && currentLocation.pathname !== nextLocation.pathname
    );

    useBeforeUnload(
        useCallback(
            (event) => {
                if (unsaved) event.preventDefault();
            },
            [unsaved]
        )
    );

    if (blocker.state !== "blocked") return null;

    return (
        <AlertDialog open onOpenChange={(open) => !open && blocker.reset()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t("management.participants.bulk.leave.title")}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t("management.participants.bulk.leave.description", {
                            count: accounts.length,
                        })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>
                        {t("management.participants.bulk.leave.stay")}
                    </AlertDialogCancel>
                    <Button
                        variant="outline"
                        className="text-bad"
                        onClick={() => blocker.proceed()}
                    >
                        {t("management.participants.bulk.leave.discard")}
                    </Button>
                    <Button
                        onClick={() => {
                            downloadCsv(contest, accounts);
                            flow.markSaved();
                            blocker.proceed();
                        }}
                    >
                        <Download />
                        {t("management.participants.bulk.leave.download")}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};

/**
 * Accounts for a room full of people who have none: contest-locked logins created in bulk (site
 * admins). The flow lives in a side sheet so the roster stays in view, and the one-time
 * credentials stay on screen — and behind the button — until the organiser leaves the page.
 */
export const TemporaryAccountsSheet = ({
    contest,
    flow,
}: {
    contest: Contest;
    flow: TemporaryAccounts;
}) => {
    const { t } = useTranslation();
    const { accounts, creating } = flow;

    return (
        <>
            <Sheet open={flow.open} onOpenChange={flow.setOpen}>
                <SheetContent
                    className="w-full gap-0 overflow-y-auto sm:max-w-lg"
                    onCloseAutoFocus={(event) => {
                        // there is no trigger element to return to, so do it by hand
                        event.preventDefault();
                        flow.opener.current?.focus();
                    }}
                >
                    <SheetHeader>
                        <SheetTitle>{t("management.participants.bulk.title")}</SheetTitle>
                        <SheetDescription>
                            {t("management.participants.bulk.description")}
                        </SheetDescription>
                    </SheetHeader>
                    <div className="flex flex-col gap-4 px-4 pb-6">
                        {creating || accounts.length === 0 ? (
                            <>
                                {accounts.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => flow.setCreating(false)}
                                        className="border-partial/40 bg-partial/12 hover:bg-partial/20 focus-visible:ring-ring flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm outline-none focus-visible:ring-2"
                                    >
                                        {t("management.participants.bulk.created", {
                                            count: accounts.length,
                                        })}
                                        <span className="text-partial font-medium">
                                            {t("management.participants.bulk.show")}
                                        </span>
                                    </button>
                                )}
                                <CreateForm contest={contest} onCreated={flow.add} />
                            </>
                        ) : (
                            <Credentials
                                contest={contest}
                                accounts={accounts}
                                onSaved={flow.markSaved}
                                onMore={() => flow.setCreating(true)}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
            <UnsavedPasswordsGuard contest={contest} flow={flow} />
        </>
    );
};

/** The button and the sheet in one piece, for a place that has nothing else to keep in sync. */
export const BulkTemporaryUsers = ({ contest }: { contest: Contest }) => {
    const flow = useTemporaryAccounts();

    return (
        <>
            <TemporaryAccountsButton flow={flow} />
            <TemporaryAccountsSheet contest={contest} flow={flow} />
        </>
    );
};
