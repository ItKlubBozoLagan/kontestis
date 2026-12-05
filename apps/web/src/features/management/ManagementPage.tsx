import {
    AdminPermissions,
    ContestMemberPermissions,
    type ContestWithPermissions,
    type FullUser,
    OrganisationPermissions,
} from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { hasPermission } from "permissio";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { contestQueries, useCreateContest } from "@/api/contests";
import { useCurrentOrganisationMembership } from "@/api/organisations";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ManagedContestRow } from "@/features/management/ManagedContestRow";
import { ContestForm } from "@/features/management/shared/ContestForm";
import { useCoarseNow } from "@/hooks/useNow";
import { usePageTitle } from "@/hooks/usePageTitle";
import { contestEnd, contestPhase } from "@/lib/contest";
import { formatMonthYear, monthKey } from "@/lib/format";
import { canInOrganisation, isAdmin } from "@/lib/permissions";
import { useOrganisationStore } from "@/stores/organisation";

const CreateContestDialog = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const user = useCurrentUser();
    const organisationId = useOrganisationStore((state) => state.organisationId);
    const { data: membership } = useCurrentOrganisationMembership();
    const [open, setOpen] = useState(false);
    const create = useCreateContest();

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Plus />
                    {t("management.page.create")}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t("management.contestForm.createTitle")}</DialogTitle>
                    <DialogDescription>
                        {t("management.contestForm.createDescription")}
                    </DialogDescription>
                </DialogHeader>
                <ContestForm
                    mode="create"
                    canSetExam={organisationId !== "1"}
                    canSetOfficial={canInOrganisation(
                        user,
                        membership?.permissions,
                        OrganisationPermissions.ADMIN
                    )}
                    pending={create.isPending}
                    onSubmit={(values) =>
                        create.mutate(values, {
                            onSuccess: (contest) => {
                                toast.success(t("management.contestForm.created"));
                                setOpen(false);
                                navigate(`/management/${contest.id}/overview`);
                            },
                        })
                    }
                />
            </DialogContent>
        </Dialog>
    );
};

const canManage = (contest: ContestWithPermissions, user: FullUser) =>
    hasPermission(contest.permissions, ContestMemberPermissions.VIEW_PRIVATE) ||
    hasPermission(contest.permissions, ContestMemberPermissions.ADMIN) ||
    isAdmin(user, AdminPermissions.VIEW_CONTEST);

const kinds = ["official", "exams", "private"] as const;

type Filter = "all" | (typeof kinds)[number];

const matches = (contest: ContestWithPermissions, filter: Filter) => {
    switch (filter) {
        case "official":
            return contest.official;
        case "exams":
            return contest.exam;
        case "private":
            return !contest.public;
        default:
            return true;
    }
};

type Month = { key: string; date: Date; contests: ContestWithPermissions[] };

/** Live (ending soonest first), upcoming (starting soonest first) and the past month by month. */
const buildTimeline = (contests: ContestWithPermissions[], now: number) => {
    const inPhase = (phase: ReturnType<typeof contestPhase>) =>
        contests.filter((contest) => contestPhase(contest, now) === phase);
    const live = inPhase("running").sort((a, b) => contestEnd(a) - contestEnd(b));
    const upcoming = inPhase("upcoming").sort(
        (a, b) => a.start_time.getTime() - b.start_time.getTime()
    );
    const months: Month[] = [];

    for (const contest of inPhase("finished").sort(
        (a, b) => b.start_time.getTime() - a.start_time.getTime()
    )) {
        const key = monthKey(contest.start_time);

        if (months.at(-1)?.key !== key)
            months.push({ key, date: contest.start_time, contests: [] });

        months.at(-1)!.contests.push(contest);
    }

    return { live, upcoming, months };
};

const Timeline = ({ contests }: { contests: ContestWithPermissions[] }) => {
    const { t, i18n } = useTranslation();
    const now = useCoarseNow();
    const { live, upcoming, months } = useMemo(() => buildTimeline(contests, now), [contests, now]);

    return (
        <>
            {live.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow text-ok flex items-center gap-1.5 px-1">
                        <span className="bg-ok animate-breathe size-1.5 rounded-full" />
                        {t("management.page.live")}
                    </h2>
                    <div className="panel border-ok/40 divide-y overflow-hidden">
                        {live.map((contest) => (
                            <ManagedContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="running"
                            />
                        ))}
                    </div>
                </section>
            )}

            {upcoming.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{t("management.page.upcoming")}</h2>
                    <div className="panel divide-y overflow-hidden">
                        {upcoming.map((contest) => (
                            <ManagedContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="upcoming"
                            />
                        ))}
                    </div>
                </section>
            )}

            {months.map((month) => (
                <section key={month.key} className="flex flex-col gap-2">
                    <h2 className="eyebrow px-1">{formatMonthYear(month.date, i18n.language)}</h2>
                    <div className="panel divide-y overflow-hidden">
                        {month.contests.map((contest) => (
                            <ManagedContestRow
                                key={contest.id.toString()}
                                contest={contest}
                                phase="finished"
                            />
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
};

/**
 * Every contest the viewer organises in this organisation, as a timeline: what is live (and what
 * is waiting in it), what is coming and the past month by month. Each row opens the contest's
 * workspace; creating a new contest starts here.
 */
export const ManagementPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const { data: contests } = useSuspenseQuery(contestQueries.all());
    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const query = useDeferredValue(search).trim().toLowerCase();

    usePageTitle(t("management.page.title"));

    const manageable = useMemo(
        () => contests.filter((contest) => canManage(contest, user)),
        [contests, user]
    );
    // only offer the filters that would show something
    const filters = useMemo(
        () => kinds.filter((kind) => manageable.some((contest) => matches(contest, kind))),
        [manageable]
    );
    const visible = useMemo(
        () =>
            manageable.filter(
                (contest) =>
                    matches(contest, filter) &&
                    (!query || contest.name.toLowerCase().includes(query))
            ),
        [manageable, filter, query]
    );

    return (
        <div className="mx-auto flex w-full max-w-[920px] flex-col gap-7">
            <header className="flex flex-col gap-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-3xl font-semibold tracking-tight">
                            {t("management.page.title")}
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {t("management.page.summary", { count: manageable.length })}
                        </p>
                    </div>
                    <CreateContestDialog />
                </div>
                {manageable.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        {filters.length > 0 && (
                            <ToggleGroup
                                type="single"
                                variant="outline"
                                size="sm"
                                value={filter}
                                onValueChange={(value) => value && setFilter(value as Filter)}
                            >
                                {(["all", ...filters] as const).map((value) => (
                                    <ToggleGroupItem key={value} value={value} className="px-3">
                                        {t(`management.page.filters.${value}`)}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                        )}
                        <div className="relative ml-auto w-full sm:w-64">
                            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                            <Input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder={t("management.page.search")}
                                aria-label={t("management.page.search")}
                                className="bg-card h-8 pl-8"
                            />
                        </div>
                    </div>
                )}
            </header>

            {manageable.length === 0 ? (
                <div className="dot-grid flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
                    <p className="text-base font-medium">{t("management.page.empty")}</p>
                    <p className="text-muted-foreground max-w-sm text-sm">
                        {t("management.page.emptyHint")}
                    </p>
                </div>
            ) : visible.length === 0 ? (
                <p className="text-muted-foreground rounded-xl border border-dashed px-6 py-14 text-center">
                    {t("management.page.noMatch")}
                </p>
            ) : (
                <Timeline contests={visible} />
            )}
        </div>
    );
};
