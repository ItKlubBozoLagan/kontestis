import { ContestMemberPermissions, type ContestMemberWithInfo } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search, UserRoundX } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { contestQueries, useRemoveContestMember, useUpdateContestMember } from "@/api/contests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AddPeople } from "@/features/management/participants/AddPeople";
import {
    TemporaryAccountsSheet,
    useTemporaryAccounts,
} from "@/features/management/participants/BulkTemporaryUsers";
import { type MemberActions, MemberRow } from "@/features/management/participants/MemberRow";
import { type Role, roleOf } from "@/features/management/participants/roles";
import { useManagedContest } from "@/features/management/useManagedContest";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useContestPhase } from "@/lib/clock";
import { isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Filter = "all" | "contestants" | "staff";
type Person = { member: ContestMemberWithInfo; role: Role };

/** Rows rendered per group before "show all": a contest can have a thousand contestants. */
const PAGE = 100;

const matches = (member: ContestMemberWithInfo, needle: string) =>
    !needle ||
    [member.full_name, member.email_domain, member.edu_mail_domain ?? ""].some((value) =>
        value.toLowerCase().includes(needle)
    );

const Group = ({
    label,
    people,
    userId,
    resultsBase,
    actions,
}: {
    label: string;
    people: Person[];
    userId: bigint;
    /** Set for exams: contestants link to their results. */
    resultsBase?: string;
    actions: MemberActions;
}) => {
    const { t } = useTranslation();
    const [all, setAll] = useState(false);

    if (people.length === 0) return null;

    const visible = all ? people : people.slice(0, PAGE);

    return (
        <section className="flex flex-col gap-2">
            <h2 className="eyebrow flex items-center gap-1.5 px-1">
                {label}
                <span className="font-mono opacity-70">{people.length}</span>
            </h2>
            <ol className="panel divide-y overflow-hidden">
                {visible.map(({ member, role }) => (
                    <MemberRow
                        key={member.id.toString()}
                        member={member}
                        role={role}
                        self={member.user_id === userId}
                        resultsHref={
                            resultsBase && role === "contestant"
                                ? `${resultsBase}/${member.user_id}`
                                : undefined
                        }
                        actions={actions}
                    />
                ))}
            </ol>
            {people.length > PAGE && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setAll((value) => !value)}
                >
                    {all
                        ? t("common.showLess")
                        : t("management.participants.showAll", { count: people.length })}
                </Button>
            )}
        </section>
    );
};

/**
 * Everyone in the contest as a roster: staff (with what each is trusted to do) apart from the
 * contestants, one search over names and domains, and the ways to let more people in right
 * above it — by email, by invite code, or as a batch of temporary accounts.
 */
export const ParticipantsPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const contest = useManagedContest();
    const phase = useContestPhase(contest);
    const { can } = useContestAccess(contest);
    const { data: members } = useSuspenseQuery(contestQueries.leaderboard(contest.id, true));
    const updateMember = useUpdateContestMember(contest.id);
    const removeMember = useRemoveContestMember(contest.id);
    const accounts = useTemporaryAccounts();
    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const needle = useDeferredValue(search).trim().toLowerCase();

    const people = useMemo(
        () =>
            [...members]
                .sort((a, b) => a.full_name.localeCompare(b.full_name))
                .map((member): Person => ({ member, role: roleOf(member) })),
        [members]
    );

    const staff = people.filter((person) => person.role !== "contestant");
    const contestants = people.filter((person) => person.role === "contestant");
    const counts = { all: people.length, contestants: contestants.length, staff: staff.length };

    const shown = (group: Person[], visible: boolean) =>
        visible ? group.filter((person) => matches(person.member, needle)) : [];
    // admins first: they are who to ask when something about the contest has to change
    const shownStaff = shown(staff, filter !== "contestants").sort(
        (a, b) => Number(b.role === "admin") - Number(a.role === "admin")
    );
    const shownContestants = shown(contestants, filter !== "staff");

    const actions: MemberActions = {
        canEditPermissions: can(ContestMemberPermissions.EDIT_USER_PERMISSIONS),
        canRemove: can(ContestMemberPermissions.REMOVE_USER),
        canGrant: can,
        onPermissions: (member, permissions) =>
            updateMember.mutateAsync(
                { userId: member.user_id, permissions },
                { onSuccess: () => toast.success(t("management.participants.permissionsSaved")) }
            ),
        onRemove: (member) =>
            removeMember.mutateAsync(member.user_id, {
                onSuccess: () => toast.success(t("management.participants.removed")),
            }),
    };

    return (
        <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6">
            <AddPeople
                contest={contest}
                phase={phase}
                canAdd={can(ContestMemberPermissions.ADD_USER)}
                accounts={isAdmin(user) ? accounts : undefined}
            />

            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-72">
                    <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={t("management.participants.search")}
                        aria-label={t("management.participants.search")}
                        className="bg-card h-8 pl-8"
                    />
                </div>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={filter}
                    onValueChange={(value) => value && setFilter(value as Filter)}
                >
                    {(["all", "contestants", "staff"] as const).map((value) => (
                        <ToggleGroupItem key={value} value={value} className="gap-1.5 px-3">
                            {t(
                                value === "all"
                                    ? "management.participants.everyone"
                                    : `management.participants.${value}`
                            )}
                            <span className="font-mono text-xs opacity-70">{counts[value]}</span>
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </div>

            {shownStaff.length + shownContestants.length === 0 && (
                <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
                    <UserRoundX className="size-8 opacity-50" />
                    <p className={cn("text-sm", !needle && "text-foreground font-medium")}>
                        {needle ? t("common.noResults") : t("management.participants.empty")}
                    </p>
                </div>
            )}

            <Group
                label={t("management.participants.staff")}
                people={shownStaff}
                userId={user.id}
                actions={actions}
            />
            <Group
                label={t("management.participants.contestants")}
                people={shownContestants}
                userId={user.id}
                resultsBase={contest.exam ? `/management/${contest.id}/results` : undefined}
                actions={actions}
            />
            {isAdmin(user) && <TemporaryAccountsSheet contest={contest} flow={accounts} />}
        </div>
    );
};
