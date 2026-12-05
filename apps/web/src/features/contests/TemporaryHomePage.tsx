import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useCurrentUser } from "@/api/auth";
import { contestQueries } from "@/api/contests";
import { ContestRow } from "@/features/contests/ContestRow";
import { useCoarseNow } from "@/hooks/useNow";
import { usePageTitle } from "@/hooks/usePageTitle";
import { compareContests, contestPhase } from "@/lib/contest";

/**
 * Landing page of temporary (contest-locked) accounts: nothing but the contests the account was
 * created for, the running one first. These accounts are handed to pupils on contest day, so the
 * page has exactly one thing to do — open the contest.
 */
export const TemporaryHomePage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const now = useCoarseNow();
    const { data: contests } = useSuspenseQuery(contestQueries.all());
    const sorted = [...contests].sort((a, b) => compareContests(a, b, now));

    usePageTitle(t("contests.temporary.title"));

    return (
        <div className="animate-rise mx-auto flex w-full max-w-[720px] flex-col gap-5">
            <header className="flex flex-col gap-1">
                <h1 className="text-3xl font-semibold tracking-tight">
                    {t("contests.temporary.title")}
                </h1>
                <p className="text-muted-foreground text-sm">{user.full_name}</p>
            </header>
            {sorted.length === 0 ? (
                <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center">
                    {t("season.empty")}
                </p>
            ) : (
                <div className="panel divide-y overflow-hidden">
                    {sorted.map((contest) => (
                        <ContestRow
                            key={contest.id.toString()}
                            contest={contest}
                            phase={contestPhase(contest, now)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};
