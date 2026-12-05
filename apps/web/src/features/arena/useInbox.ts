import { ContestMemberPermissions, type ContestQuestion } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import { contestQueries } from "@/api/contests";
import type { Arena } from "@/features/arena/context";
import { useSeenStore } from "@/stores/seen";

const newestFirst = <T extends { id: bigint }>(a: T, b: T) =>
    b.id > a.id ? 1 : b.id < a.id ? -1 : 0;

/** Whether the last word in a thread is the asker's, i.e. staff still owe an answer. */
export const awaitsAnswer = (thread: ContestQuestion) =>
    !thread.last_message_member_id || thread.last_message_member_id === thread.contest_member_id;

const byLastMessage = (a: ContestQuestion, b: ContestQuestion) =>
    (b.last_message_at?.getTime() ?? 0) - (a.last_message_at?.getTime() ?? 0) || newestFirst(a, b);

/**
 * A thread with a message the viewer hasn't opened that is addressed to them: an answer when
 * they asked, a waiting question when they are staff.
 */
const isUnread = (
    thread: ContestQuestion,
    seenAt: number,
    memberId: bigint | undefined,
    isStaff: boolean
) => {
    if ((thread.last_message_at?.getTime() ?? 0) <= seenAt) return false;

    const mine = memberId !== undefined && thread.contest_member_id === memberId;

    return mine ? !awaitsAnswer(thread) : isStaff && awaitsAnswer(thread);
};

/**
 * Announcements and question threads of the arena's contest, with what is new to the viewer.
 * Announcements are polled faster while the contest runs: a clarification that changes a
 * problem must reach everyone within seconds, wherever they are in the arena.
 */
export const useInbox = ({ contest, phase, access }: Arena) => {
    const contestKey = contest.id.toString();
    const canViewQuestions = access.can(ContestMemberPermissions.VIEW_QUESTIONS);
    const seenAnnouncement = useSeenStore((state) => state.announcements[contestKey]);
    const seenThreads = useSeenStore((state) => state.threads);
    const markAnnouncement = useSeenStore((state) => state.markAnnouncement);

    const { data: announcementData } = useQuery({
        ...contestQueries.announcements(contest.id),
        refetchInterval: phase === "running" ? 20_000 : false,
    });
    const { data: threadData } = useQuery({
        ...contestQueries.questions(contest.id),
        enabled: access.isRegistered || canViewQuestions,
        refetchInterval: phase === "running" ? 20_000 : false,
    });

    const announcements = useMemo(
        () => [...(announcementData ?? [])].sort(newestFirst),
        [announcementData]
    );
    const threads = useMemo(() => [...(threadData ?? [])].sort(byLastMessage), [threadData]);

    const unseenAnnouncements = useMemo(
        () =>
            announcements.filter(
                (announcement) => !seenAnnouncement || announcement.id > BigInt(seenAnnouncement)
            ),
        [announcements, seenAnnouncement]
    );

    const memberId = access.member?.id;
    const unreadThreads = useMemo(
        () =>
            threads.filter((thread) =>
                isUnread(thread, seenThreads[thread.id.toString()] ?? 0, memberId, canViewQuestions)
            ),
        [threads, seenThreads, memberId, canViewQuestions]
    );

    const markAnnouncementsSeen = useCallback(() => {
        const [newest] = announcements;

        if (newest) markAnnouncement(contestKey, newest.id.toString());
    }, [announcements, contestKey, markAnnouncement]);

    return {
        announcements,
        threads,
        unseenAnnouncements,
        unreadThreads,
        markAnnouncementsSeen,
        canViewQuestions,
        canAnswerQuestions: access.can(ContestMemberPermissions.ANSWER_QUESTIONS),
        unread: unseenAnnouncements.length + unreadThreads.length,
    };
};
