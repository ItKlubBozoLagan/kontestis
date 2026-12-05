import { create } from "zustand";
import { persist } from "zustand/middleware";

type SeenState = {
    /** contest id -> id of the newest announcement the viewer has acknowledged */
    announcements: Record<string, string>;
    /** question thread id -> time (ms) of the newest message the viewer has seen */
    threads: Record<string, number>;
    markAnnouncement: (contestId: string, announcementId: string) => void;
    markThread: (threadId: string, at: number) => void;
};

/** What the viewer has already read in contest inboxes, so new items can be called out. */
export const useSeenStore = create<SeenState>()(
    persist(
        (set) => ({
            announcements: {},
            threads: {},
            markAnnouncement: (contestId, announcementId) =>
                set((state) => ({
                    announcements: { ...state.announcements, [contestId]: announcementId },
                })),
            markThread: (threadId, at) =>
                set((state) => ({ threads: { ...state.threads, [threadId]: at } })),
        }),
        { name: "@kontestis/web/seen" }
    )
);
