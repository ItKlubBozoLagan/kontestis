import type { ContestMemberWithInfo, ContestQuestion } from "@kontestis/models";

import {
    byLatestActivity,
    byLongestWaiting,
    needsReply,
} from "@/features/management/shared/questions";

export type QueueRow = {
    thread: ContestQuestion;
    /** Who asked. */
    author: string;
    /** The asker had the last word, so the jury owes an answer. */
    waiting: boolean;
};

export type Queue = { waiting: QueueRow[]; answered: QueueRow[] };

/**
 * Threads the way the jury works through them: everyone still waiting first (longest wait on
 * top), then the answered ones as history (latest on top).
 */
export const buildQueue = (
    threads: ContestQuestion[],
    members: ContestMemberWithInfo[] | undefined,
    unknown: string
): Queue => {
    const names = new Map(members?.map((member) => [member.id.toString(), member.full_name]));
    const row = (thread: ContestQuestion): QueueRow => ({
        thread,
        author: names.get(thread.contest_member_id.toString()) ?? unknown,
        waiting: needsReply(thread),
    });

    return {
        waiting: threads.filter(needsReply).sort(byLongestWaiting).map(row),
        answered: threads
            .filter((thread) => !needsReply(thread))
            .sort(byLatestActivity)
            .map(row),
    };
};

/** Narrows a queue to the rows mentioning `needle` in the question or the asker's name. */
export const searchQueue = (queue: Queue, needle: string): Queue => {
    if (!needle) return queue;

    const matches = (row: QueueRow) =>
        row.thread.question.toLowerCase().includes(needle) ||
        row.author.toLowerCase().includes(needle);

    return { waiting: queue.waiting.filter(matches), answered: queue.answered.filter(matches) };
};

const pad = (value: number) => value.toString().padStart(2, "0");

/** "45s", "12m", "1h 05m", "3d": how long someone has been waiting, short enough for a list. */
export const formatWait = (millis: number) => {
    const seconds = Math.max(0, Math.floor(millis / 1000));

    if (seconds < 60) return `${seconds}s`;

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) return `${minutes}m`;

    const hours = Math.floor(minutes / 60);

    return hours < 24 ? `${hours}h ${pad(minutes % 60)}m` : `${Math.floor(hours / 24)}d`;
};

/** After this long without an answer during a running contest the wait turns red. */
export const LONG_WAIT = 5 * 60_000;
