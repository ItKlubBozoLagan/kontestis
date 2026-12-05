import {
    ContestMemberPermissionNames,
    ContestMemberPermissions,
    type ContestMemberWithInfo,
} from "@kontestis/models";
import { ClipboardCheck, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PermissionsDialog } from "@/components/common/PermissionsDialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
    dutiesOf,
    isRanked,
    isTemporary,
    type Role,
} from "@/features/management/participants/roles";
import { rankFromElo } from "@/lib/rank";

export type MemberActions = {
    /** Whether the viewer may change anyone's permissions at all. */
    canEditPermissions: boolean;
    canRemove: boolean;
    /** Whether the viewer holds a permission themselves, and so may hand it out. */
    canGrant: (permission: ContestMemberPermissions) => boolean;
    onPermissions: (member: ContestMemberWithInfo, permissions: bigint) => Promise<unknown>;
    onRemove: (member: ContestMemberWithInfo) => Promise<unknown>;
};

/** What a staff member was trusted with, as words rather than a bitset. */
const Duties = ({ member, role }: { member: ContestMemberWithInfo; role: Role }) => {
    const { t } = useTranslation();

    if (role === "contestant") return null;

    return (
        <span className="flex flex-wrap items-center gap-1">
            {role === "admin" ? (
                <span className="border-primary/40 bg-primary/12 text-primary flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-medium">
                    <ShieldCheck className="size-3" />
                    {t("management.participants.fullAccess")}
                </span>
            ) : (
                dutiesOf(member).map((duty) => (
                    <span
                        key={duty}
                        className="text-muted-foreground flex h-5 items-center rounded-full border px-2 text-[11px] font-medium"
                    >
                        {t(`management.participants.duties.${duty}`)}
                    </span>
                ))
            )}
            {role === "staff" && isRanked(member) && (
                <span className="text-muted-foreground text-[11px]">
                    {t("management.participants.stillRanked")}
                </span>
            )}
        </span>
    );
};

/**
 * One person in the contest: who they are (name, where their account comes from, rating), what
 * they are trusted with, and the two things an organiser does to a member — change their
 * permissions or take them out.
 */
export const MemberRow = ({
    member,
    role,
    self,
    resultsHref,
    actions,
}: {
    member: ContestMemberWithInfo;
    role: Role;
    self: boolean;
    /** Exam results of this member, when the contest is an exam and they compete. */
    resultsHref?: string;
    actions: MemberActions;
}) => {
    const { t } = useTranslation();
    const rank = rankFromElo(member.elo);
    const { email_domain: domain, edu_mail_domain: eduDomain } = member;
    const showEdu = !!eduDomain && eduDomain.toLowerCase() !== domain.toLowerCase();

    return (
        <li className="hover:bg-muted/40 flex items-center gap-x-3 px-4 py-2">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                {/* one line from md up, so a long roster stays scannable: name, then domain */}
                <span className="flex min-w-0 flex-col gap-x-4 gap-y-0.5 md:flex-row md:items-center">
                    <span className="flex min-w-0 items-center gap-2 md:flex-1">
                        <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: rank.color }}
                            title={t(`ranks.${rank.name}`)}
                        />
                        <span className="truncate font-medium">{member.full_name}</span>
                        {self && (
                            <span className="bg-secondary text-muted-foreground shrink-0 rounded px-1.5 text-[11px] font-medium">
                                {t("management.participants.you")}
                            </span>
                        )}
                    </span>
                    <span className="text-muted-foreground flex min-w-0 items-center gap-x-2 pl-4 font-mono text-xs md:w-52 md:shrink-0 md:pl-0 lg:w-64">
                        {isTemporary(member) ? (
                            // their address is synthetic; what matters is the kind of account
                            <span className="flex items-center gap-1 font-sans">
                                <KeyRound className="size-3" />
                                {t("management.participants.temporary")}
                            </span>
                        ) : (
                            <span className="truncate">{domain}</span>
                        )}
                        {showEdu && (
                            <span className="text-primary truncate" title="AAI@EduHr">
                                {eduDomain}
                            </span>
                        )}
                    </span>
                </span>
                <span className="pl-4 empty:hidden">
                    <Duties member={member} role={role} />
                </span>
            </span>
            <span
                className="w-11 shrink-0 text-right font-mono text-sm tabular-nums"
                style={{ color: rank.color }}
                title={t(`ranks.${rank.name}`)}
            >
                {member.elo}
            </span>
            <span className="flex shrink-0 items-center gap-0.5">
                {resultsHref && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-foreground size-8"
                                asChild
                            >
                                <Link
                                    to={resultsHref}
                                    aria-label={t("management.participants.results", {
                                        name: member.full_name,
                                    })}
                                >
                                    <ClipboardCheck />
                                </Link>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("management.results.title")}</TooltipContent>
                    </Tooltip>
                )}
                <PermissionsDialog
                    name={member.full_name}
                    names={ContestMemberPermissionNames}
                    bits={ContestMemberPermissions}
                    value={member.contest_permissions}
                    disabled={!actions.canEditPermissions}
                    canGrant={actions.canGrant}
                    onSave={(permissions) => actions.onPermissions(member, permissions)}
                    trigger={
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-foreground"
                            disabled={!actions.canEditPermissions}
                            aria-label={t("management.participants.permissionsFor", {
                                name: member.full_name,
                            })}
                        >
                            <KeyRound />
                            <span className="hidden md:inline">
                                {t("management.participants.permissions")}
                            </span>
                        </Button>
                    }
                />
                {actions.canRemove && !self && role !== "admin" ? (
                    <ConfirmDialog
                        title={t("management.participants.removeTitle", {
                            name: member.full_name,
                        })}
                        description={t("management.participants.removeDescription")}
                        confirmLabel={t("management.participants.remove")}
                        onConfirm={() => actions.onRemove(member)}
                        trigger={
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-destructive size-8"
                                aria-label={t("management.participants.removeFor", {
                                    name: member.full_name,
                                })}
                            >
                                <Trash2 />
                            </Button>
                        }
                    />
                ) : (
                    actions.canRemove && <span className="size-8" aria-hidden />
                )}
            </span>
        </li>
    );
};
