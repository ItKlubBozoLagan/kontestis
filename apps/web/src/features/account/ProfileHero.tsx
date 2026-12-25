import type { FullUser, Organisation, OrganisationMember } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, KeyRound, ShieldCheck } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { statsQueries } from "@/api/stats";
import { rankInk } from "@/components/badges/RankBadge";
import { Ring } from "@/components/common/Ring";
import { UserAvatar } from "@/components/layout/UserMenu";
import { averageScore, type ContestEntry } from "@/features/account/history";
import { memberRole } from "@/features/organisations/model";
import { OrganisationMark } from "@/features/organisations/OrganisationMark";
import { formatPercent } from "@/lib/format";
import { isAdmin } from "@/lib/permissions";
import { nextRank, rankFromElo } from "@/lib/rank";

const Chip = ({
    icon: Icon,
    children,
}: {
    icon?: ComponentType<{ className?: string }>;
    children: ReactNode;
}) => (
    <span className="text-muted-foreground bg-card/60 flex h-6 max-w-full items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium">
        {Icon && <Icon className="size-3 shrink-0" />}
        <span className="truncate">{children}</span>
    </span>
);

/** The rating as the page's one big number, with how far the next rank is. */
const Rating = ({ elo }: { elo: number }) => {
    const { t } = useTranslation();
    const rank = rankFromElo(elo);
    const upcoming = nextRank(elo);
    const progress = upcoming ? (elo - rank.min) / (upcoming.min - rank.min) : 1;

    return (
        <>
            <span className="flex items-baseline gap-2.5">
                <span className="font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl">
                    {elo}
                </span>
                <span className="text-lg font-semibold" style={{ color: rankInk(rank.color) }}>
                    {t(`ranks.${rank.name}`)}
                </span>
            </span>
            <span className="flex w-full max-w-64 flex-col gap-1.5 md:items-end">
                <span className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                    <span
                        className="block h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${progress * 100}%`, backgroundColor: rank.color }}
                    />
                </span>
                <span className="text-muted-foreground text-xs md:text-right">
                    {upcoming
                        ? t("account.rating.toNext", {
                              points: upcoming.min - elo,
                              rank: t(`ranks.${upcoming.name}`),
                          })
                        : t("account.rating.top")}
                </span>
            </span>
        </>
    );
};

const Unrated = ({ member }: { member: boolean }) => {
    const { t } = useTranslation();

    return (
        <>
            <span className="text-muted-foreground text-3xl leading-none font-semibold tracking-tight">
                {t("ranks.unrated")}
            </span>
            <span className="text-muted-foreground max-w-64 text-xs md:text-right">
                {t(member ? "account.rating.unrated" : "account.rating.guest")}
            </span>
        </>
    );
};

const Stat = ({
    label,
    value,
    hint,
    ring,
}: {
    label: string;
    value: ReactNode;
    hint: string;
    ring?: ReactNode;
}) => (
    <div className="flex min-w-0 items-center gap-3">
        {ring}
        <div className="flex min-w-0 flex-col">
            <span className="eyebrow truncate">{label}</span>
            <span className="font-mono text-xl leading-tight font-semibold tabular-nums">
                {value}
            </span>
            <span className="text-muted-foreground truncate text-xs">{hint}</span>
        </div>
    </div>
);

/** The record behind the rating: problems solved, accuracy and contests, in one strip. */
const TrackRecord = ({ entries }: { entries: ContestEntry[] }) => {
    const { t } = useTranslation();
    const { data: overview } = useQuery(statsQueries.overview());
    const average = averageScore(entries);
    const solved =
        overview && overview.problems > 0 ? overview.solved_problems / overview.problems : 0;
    const accuracy =
        overview && overview.submissions > 0
            ? overview.accepted_submissions / overview.submissions
            : undefined;

    return (
        <div className="relative grid grid-cols-2 gap-x-6 gap-y-4 border-t px-6 py-4 sm:px-8 lg:grid-cols-4">
            <Stat
                label={t("account.stats.solved")}
                value={overview?.solved_problems ?? "–"}
                hint={t("account.stats.ofProblems", { count: overview?.problems ?? 0 })}
                ring={<Ring ratio={solved} size={38} stroke={4.5} color="var(--ok)" />}
            />
            <Stat
                label={t("account.stats.accepted")}
                value={accuracy === undefined ? "–" : formatPercent(accuracy)}
                hint={t("account.stats.ofSubmissions", { count: overview?.submissions ?? 0 })}
                ring={<Ring ratio={accuracy ?? 0} size={38} stroke={4.5} />}
            />
            <Stat
                label={t("account.stats.contests")}
                value={entries.length}
                hint={t("account.stats.contestsHint")}
            />
            <Stat
                label={t("account.stats.average")}
                value={average === undefined ? "–" : formatPercent(average)}
                hint={t("account.stats.averageHint")}
            />
        </div>
    );
};

/**
 * Who this is and how they stand: the face and name, where they belong (organisation, school
 * identity, how they sign in), the rating as the one big number and the record behind it.
 */
export const ProfileHero = ({
    user,
    organisation,
    membership,
    elo,
    entries,
}: {
    user: FullUser;
    organisation?: Organisation;
    /** `null` for a site admin looking around an organisation they are not a member of. */
    membership?: OrganisationMember | null;
    /** Undefined before the first rated contest. */
    elo: number | undefined;
    entries: ContestEntry[];
}) => {
    const { t } = useTranslation();
    const ring = elo === undefined ? "var(--border)" : rankFromElo(elo).color;
    const role = organisation && membership ? memberRole(membership, organisation) : undefined;

    return (
        <section className="panel relative overflow-hidden">
            <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_65%)]" />
            <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <div className="flex min-w-0 items-start gap-4 sm:gap-5">
                    <span
                        className="shrink-0 rounded-full p-[3px]"
                        style={{ boxShadow: `inset 0 0 0 2px ${ring}` }}
                    >
                        <UserAvatar
                            name={user.full_name}
                            src={user.picture_url}
                            className="size-16 sm:size-20"
                            fallbackClassName="text-2xl"
                        />
                    </span>
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="flex min-w-0 flex-col gap-1">
                            <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">
                                {user.full_name}
                            </h1>
                            <p className="text-muted-foreground truncate font-mono text-xs sm:text-sm">
                                {user.email}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {organisation && (
                                <span className="text-muted-foreground bg-card/60 flex h-6 max-w-full items-center gap-1.5 rounded-full border pr-2.5 pl-1 text-xs font-medium">
                                    <OrganisationMark
                                        name={organisation.name}
                                        src={organisation.avatar_url || undefined}
                                        className="size-4 rounded-full text-[8px]"
                                    />
                                    <span className="truncate">
                                        {organisation.name}
                                        {role && role !== "member" && (
                                            <> · {t(`organisations.roles.${role}`)}</>
                                        )}
                                    </span>
                                </span>
                            )}
                            {user.is_edu && (
                                <Chip icon={GraduationCap}>
                                    {t("account.chips.edu", {
                                        organisation: user.edu_data.associated_org,
                                    })}
                                </Chip>
                            )}
                            <Chip icon={KeyRound}>{t(`account.signIn.${user.auth_source}`)}</Chip>
                            {isAdmin(user) && (
                                <Chip icon={ShieldCheck}>{t("account.chips.admin")}</Chip>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-2 md:items-end">
                    <span className="eyebrow">
                        {t("account.rating.label", { organisation: organisation?.name ?? "…" })}
                    </span>
                    {elo === undefined ? (
                        // nothing until the membership is known, so a rating isn't denied at first
                        membership !== undefined && <Unrated member={membership !== null} />
                    ) : (
                        <Rating elo={elo} />
                    )}
                </div>
            </div>
            <TrackRecord entries={entries} />
        </section>
    );
};
