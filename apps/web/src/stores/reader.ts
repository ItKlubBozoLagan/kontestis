import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ReaderFont = "serif" | "sans";
export type ReaderSize = "s" | "m" | "l";

type ReaderState = {
    font: ReaderFont;
    size: ReaderSize;
    setFont: (font: ReaderFont) => void;
    setSize: (size: ReaderSize) => void;
};

/** How the viewer likes problem statements typeset. */
export const useReaderStore = create<ReaderState>()(
    persist(
        (set) => ({
            font: "serif",
            size: "m",
            setFont: (font) => set({ font }),
            setSize: (size) => set({ size }),
        }),
        { name: "@kontestis/web/reader" }
    )
);
