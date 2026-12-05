import { Fragment } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { modKey } from "@/hooks/useHotkeys";
import { cn } from "@/lib/utils";
import { usePrefsStore } from "@/stores/prefs";
import { useUiStore } from "@/stores/ui";

const Keys = ({ keys }: { keys: string[] }) => (
    <span className="flex items-center gap-1">
        {keys.map((key) => (
            <kbd key={key} className="kbd">
                {key}
            </kbd>
        ))}
    </span>
);

type Group = {
    title: string;
    /** Rows of this group are single keys, which the viewer can switch off. */
    plain: boolean;
    items: [string, string[]][];
};

/**
 * Cheat sheet for every keyboard shortcut, opened with `?`. It is also where single-key
 * shortcuts are switched off — for people who dictate, or whose assistive technology types
 * characters of its own (WCAG 2.1.4); chords with Ctrl/⌘ keep working either way.
 */
export const ShortcutsDialog = () => {
    const { t } = useTranslation();
    const open = useUiStore((state) => state.shortcutsOpen);
    const setOpen = useUiStore((state) => state.setShortcutsOpen);
    const enabled = usePrefsStore((state) => state.keyShortcuts);
    const setEnabled = usePrefsStore((state) => state.setKeyShortcuts);
    const mod = modKey();

    const groups: Group[] = [
        {
            title: t("shell.shortcuts.always"),
            plain: false,
            items: [
                [t("shell.shortcuts.palette"), [mod, "K"]],
                [t("shell.shortcuts.paste"), [mod, "V"]],
                [t("shell.shortcuts.submit"), [mod, "↵"]],
                [t("shell.shortcuts.save"), [mod, "S"]],
            ],
        },
        {
            title: t("shell.shortcuts.general"),
            plain: true,
            items: [
                [t("shell.shortcuts.search"), ["/"]],
                [t("shell.shortcuts.help"), ["?"]],
                [t("nav.dashboard"), ["G", "H"]],
                [t("nav.contests"), ["G", "C"]],
                [t("nav.problems"), ["G", "P"]],
                [t("nav.management"), ["G", "M"]],
                [t("nav.account"), ["G", "A"]],
            ],
        },
        {
            title: t("shell.shortcuts.arena"),
            plain: true,
            items: [
                [t("shell.shortcuts.nextProblem"), ["]"]],
                [t("shell.shortcuts.previousProblem"), ["["]],
                [t("shell.shortcuts.overview"), ["G", "O"]],
                [t("shell.shortcuts.standings"), ["G", "S"]],
                [t("shell.shortcuts.inbox"), ["G", "I"]],
            ],
        },
        {
            title: t("shell.shortcuts.organiser"),
            plain: true,
            items: [
                [t("shell.shortcuts.section"), ["1", "–", "6"]],
                [t("shell.shortcuts.nextSection"), ["]"]],
                [t("shell.shortcuts.previousSection"), ["["]],
                [t("shell.shortcuts.participantView"), ["G", "V"]],
                [t("shell.shortcuts.answer"), ["R"]],
                [t("shell.shortcuts.announce"), ["N"]],
                [t("shell.shortcuts.questionMove"), ["J", "K"]],
            ],
        },
    ];

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t("shell.shortcuts.title")}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {groups.map((group) => (
                        <div
                            key={group.title}
                            className={cn(
                                "flex flex-col gap-2",
                                group.plain && !enabled && "opacity-45"
                            )}
                        >
                            <span className="eyebrow">{group.title}</span>
                            <dl className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-sm">
                                {group.items.map(([label, keys]) => (
                                    <Fragment key={label}>
                                        <dt>{label}</dt>
                                        <dd>
                                            <Keys keys={keys} />
                                        </dd>
                                    </Fragment>
                                ))}
                            </dl>
                        </div>
                    ))}
                </div>
                <Label className="bg-muted/50 flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5 font-normal">
                    <span className="flex flex-col gap-0.5">
                        <span className="font-medium">{t("shell.shortcuts.toggle")}</span>
                        <span className="text-muted-foreground text-xs">
                            {t("shell.shortcuts.toggleHint", { mod })}
                        </span>
                    </span>
                    <Switch checked={enabled} onCheckedChange={setEnabled} />
                </Label>
            </DialogContent>
        </Dialog>
    );
};
