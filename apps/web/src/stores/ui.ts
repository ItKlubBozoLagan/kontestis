import { create } from "zustand";

type UiState = {
    paletteOpen: boolean;
    shortcutsOpen: boolean;
    /** Contest whose arena is on screen; the top bar hides its own live pill for it. */
    arenaContestId: string | null;
    /** Contest whose organiser workspace is on screen; the palette offers its sections. */
    workspaceContestId: string | null;
    setPaletteOpen: (open: boolean) => void;
    setShortcutsOpen: (open: boolean) => void;
    setArenaContestId: (id: string | null) => void;
    setWorkspaceContestId: (id: string | null) => void;
};

let focusBeforePalette: Element | null = null;

/**
 * Puts the keyboard focus back where it was before the palette opened. The palette has no
 * trigger element of its own (it opens from a hotkey), so nothing else would restore it.
 */
export const restoreFocusAfterPalette = () => {
    if (focusBeforePalette instanceof HTMLElement && focusBeforePalette.isConnected)
        focusBeforePalette.focus();

    focusBeforePalette = null;
};

/** Ephemeral shell state shared by the rail, top bar, command palette and hotkeys. */
export const useUiStore = create<UiState>()((set) => ({
    paletteOpen: false,
    shortcutsOpen: false,
    arenaContestId: null,
    workspaceContestId: null,
    setPaletteOpen: (paletteOpen) => {
        if (paletteOpen) focusBeforePalette = document.activeElement;

        set({ paletteOpen });
    },
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
    setArenaContestId: (arenaContestId) => set({ arenaContestId }),
    setWorkspaceContestId: (workspaceContestId) => set({ workspaceContestId }),
}));
