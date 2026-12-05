import { useEffect, useRef } from "react";

import { usePrefsStore } from "@/stores/prefs";

export type Hotkeys = Record<string, (event: KeyboardEvent) => void>;

const OVERLAYS = ".cm-editor, [role=dialog], [role=menu], [role=listbox]";

/** Typing somewhere, or inside an overlay that owns the keyboard (dialog, menu, listbox). */
const isBusy = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.closest(OVERLAYS) !== null);

const SEQUENCE_WINDOW = 900;

/**
 * What the modifier keys mean for this key press. AltGr arrives as Ctrl+Alt on Windows and many
 * layouts need it (or Option on a Mac) for plain characters — `[` and `]` on the Croatian
 * layout — so those presses count as typing a character, not as a chord.
 */
const modifiers = (event: KeyboardEvent) => {
    const symbol = event.key.length === 1 && !/[\da-z]/i.test(event.key);
    // Ctrl+Alt is only AltGr when a symbol came out of it; Ctrl+Alt+G stays a chord (and on a
    // Mac Ctrl+Option belongs to VoiceOver, while Option alone is what types the symbol)
    const altGraph =
        event.getModifierState("AltGraph") || (!isMac() && event.ctrlKey && event.altKey && symbol);
    const option = isMac() && event.altKey && !event.ctrlKey && symbol;

    return {
        mod: (event.metaKey || event.ctrlKey) && !altGraph,
        typesCharacter: !event.altKey || altGraph || option,
    };
};

const keyShortcutsEnabled = () => usePrefsStore.getState().keyShortcuts;

/** What a key press is to the shortcut system: a chord, a plain key, or none of our business. */
const classify = (event: KeyboardEvent): "chord" | "plain" | "ignore" => {
    if (event.defaultPrevented || event.isComposing) return "ignore";

    const { mod, typesCharacter } = modifiers(event);

    if (mod) return event.altKey || event.shiftKey ? "ignore" : "chord";

    return typesCharacter && !isBusy(event.target) && keyShortcutsEnabled() ? "plain" : "ignore";
};

type Pending = { key: string; at: number } | null;

/** Handler for a plain key: a sequence completed by it (`g` then `h`) wins over the key alone. */
const resolve = (hotkeys: Hotkeys, key: string, previous: Pending) => {
    const sequence =
        previous && Date.now() - previous.at < SEQUENCE_WINDOW
            ? hotkeys[`${previous.key} ${key}`]
            : undefined;

    return { handler: sequence ?? hotkeys[key], isSequence: !!sequence };
};

const startsSequence = (hotkeys: Hotkeys, key: string) =>
    Object.keys(hotkeys).some((it) => it.startsWith(`${key} `));

/**
 * Global keyboard shortcuts. Keys are either a single key (`"?"`, `"["`), a modifier chord
 * (`"mod+k"`, `"mod+enter"`) or a two-key sequence (`"g h"`). Plain keys and sequences are
 * ignored while typing in a field, while a dialog is open, and when the viewer has turned
 * single-key shortcuts off; chords always fire.
 */
export const useHotkeys = (hotkeys: Hotkeys, enabled = true) => {
    const latest = useRef(hotkeys);
    const pending = useRef<Pending>(null);

    latest.current = hotkeys;

    useEffect(() => {
        if (!enabled) return;

        const plain = (key: string, event: KeyboardEvent) => {
            const { handler, isSequence } = resolve(latest.current, key, pending.current);

            pending.current =
                !handler && startsSequence(latest.current, key) ? { key, at: Date.now() } : null;

            if (isSequence) event.preventDefault();

            handler?.(event);
        };

        const onKeyDown = (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            const kind = classify(event);

            if (kind === "chord") latest.current[`mod+${key}`]?.(event);
            else if (kind === "plain") plain(key, event);
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [enabled]);
};

export const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);

/** "⌘" on Apple platforms, "Ctrl" elsewhere. */
export const modKey = () => (isMac() ? "⌘" : "Ctrl");
