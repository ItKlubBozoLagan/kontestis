import type { ContestQuestion } from "@kontestis/models";

import { snowflakeTime } from "@/lib/snowflake";

const FOLLOW_UP_GAP = 5000;

/** A thread needs a reply when the last message is from the participant who opened it. */
export const needsReply = (thread: ContestQuestion) =>
    !thread.last_message_member_id || thread.last_message_member_id === thread.contest_member_id;

/** When the question was asked (a thread is created together with its first message). */
export const askedAt = (thread: ContestQuestion) => snowflakeTime(thread.id);

/** Time of the last word in a thread: since when the asker waits, or when they got an answer. */
export const lastActivity = (thread: ContestQuestion) => thread.last_message_at ?? askedAt(thread);

/** The opening message is the question itself; a later message by the asker is a follow-up. */
export const hasFollowUp = (thread: ContestQuestion) =>
    needsReply(thread) &&
    lastActivity(thread).getTime() - askedAt(thread).getTime() > FOLLOW_UP_GAP;

/** Queue order for the jury: whoever has waited longest comes first. */
export const byLongestWaiting = (a: ContestQuestion, b: ContestQuestion) =>
    lastActivity(a).getTime() - lastActivity(b).getTime() || (a.id > b.id ? 1 : -1);

/** History order: the most recently touched thread first. */
export const byLatestActivity = (a: ContestQuestion, b: ContestQuestion) =>
    lastActivity(b).getTime() - lastActivity(a).getTime() || (b.id > a.id ? 1 : -1);
