import { create } from "zustand";
import { persist } from "zustand/middleware";

type PrefsState = {
    /**
     * Single-key shortcuts (`[`, `g c`, `?`, `/`). People who dictate, or whose assistive
     * technology sends stray characters, need to be able to turn them off; chords such as
     * Ctrl+K and Ctrl+Enter always stay on.
     */
    keyShortcuts: boolean;
    setKeyShortcuts: (enabled: boolean) => void;
};

/** Per-browser preferences of the viewer that are not tied to a page. */
export const usePrefsStore = create<PrefsState>()(
    persist(
        (set) => ({
            keyShortcuts: true,
            setKeyShortcuts: (keyShortcuts) => set({ keyShortcuts }),
        }),
        { name: "@kontestis/web/prefs" }
    )
);
