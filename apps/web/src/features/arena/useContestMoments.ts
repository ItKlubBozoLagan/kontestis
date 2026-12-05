import type { Contest } from "@kontestis/models";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { contestEnd } from "@/lib/contest";

const MINUTE = 60_000;
const WARNINGS = [15, 5, 1];
// setTimeout overflows past ~24.8 days
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Speaks up at the moments of a contest that are easy to miss with your head in a problem: it
 * started, 15 / 5 / 1 minutes remain, it is over. Only moments that are still in the future when
 * the arena opens are scheduled, so reloading never replays an old one.
 */
export const useContestMoments = (
    contest: Pick<Contest, "id" | "start_time" | "duration_seconds">
) => {
    const { t } = useTranslation();
    const start = contest.start_time.getTime();
    const end = contestEnd(contest);

    useEffect(() => {
        const now = Date.now();
        const moments: [number, () => void][] = [
            [start, () => toast.success(t("arena.moments.started"))],
            ...WARNINGS.filter((minutes) => end - start > minutes * MINUTE).map(
                (minutes): [number, () => void] => [
                    end - minutes * MINUTE,
                    () =>
                        toast.warning(t("arena.moments.left", { count: minutes }), {
                            duration: 10_000,
                        }),
                ]
            ),
            [end, () => toast.info(t("arena.moments.over"), { duration: 10_000 })],
        ];

        const timers = moments
            .filter(([at]) => at > now && at - now < MAX_DELAY)
            .map(([at, announce]) => setTimeout(announce, at - now));

        return () => timers.forEach((timer) => clearTimeout(timer));
    }, [start, end, t]);
};
