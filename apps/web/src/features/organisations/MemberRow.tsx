import {
    type Organisation,
    type OrganisationMemberWithInfo,
    OrganisationPermissionNames,
    OrganisationPermissions,
} from "@kontestis/models";
import { Crown, Gauge, ShieldCheck, UserMinus, Wrench } from "lucide-react";
import { type ComponentProps, type ComponentType, useState } from "react";
import { useTranslation } from "react-i18next";

import { RankBadge } from "@/components/badges/RankBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PermissionsDialog } from "@/components/common/PermissionsDialog";
import { UserAvatar } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { grantedPermissions, type MemberRole } from "@/features/organisations/model";
import { cn } from "@/lib/utils";

/**
 * An icon-only row action with its name in a tooltip. It passes everything it is given on to
 * the button, so it can be handed to a dialog as its trigger.
 */
export const IconAction = ({
    label,
    className,
    children,
    ...props
}: ComponentProps<"button"> & { label: string }) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                className={cn("text-muted-foreground hover:text-foreground", className)}
                {...props}
            >
                {children}
            </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
    </Tooltip>
);

const roleStyle: Record<
    MemberRole,
    { icon?: ComponentType<{ className?: string }>; tone: string }
> = {
    owner: { icon: Crown, tone: "border-primary/40 bg-primary/10 text-primary" },
    admin: { icon: ShieldCheck, tone: "bg-secondary text-foreground" },
    staff: { icon: Wrench, tone: "text-muted-foreground" },
    member: { tone: "text-muted-foreground border-transparent px-0" },
};

/** The one word for what somebody is here; only the owner takes the accent. */
export const RoleChip = ({ role, className }: { role: MemberRole; className?: string }) => {
    const { t } = useTranslation();
    const { icon: Icon, tone } = roleStyle[role];

    return (
        <span
            className={cn(
                "inline-flex h-5.5 w-fit items-center gap-1 rounded-md border px-1.5 text-xs font-medium whitespace-nowrap",
                tone,
                className
            )}
        >
            {Icon && <Icon className="size-3" />}
            {t(`organisations.roles.${role}`)}
        </span>
    );
};

const EloDialog = ({
    member,
    onSave,
}: {
    member: OrganisationMemberWithInfo;
    onSave: (elo: number) => Promise<unknown>;
}) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [elo, setElo] = useState(String(member.elo));
    const [saving, setSaving] = useState(false);
    const valid = /^\d{1,5}$/.test(elo);

    const save = async () => {
        if (!valid || saving) return;

        setSaving(true);

        try {
            await onSave(Number(elo));
            setOpen(false);
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) setElo(String(member.elo));
            }}
        >
            <DialogTrigger asChild>
                <IconAction label={t("organisations.manage.members.editElo")}>
                    <Gauge />
                </IconAction>
            </DialogTrigger>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle>{t("organisations.manage.members.eloTitle")}</DialogTitle>
                    <DialogDescription>
                        {t("organisations.manage.members.eloDescription", {
                            name: member.full_name,
                        })}
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void save();
                    }}
                >
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="member-elo">{t("organisations.manage.members.elo")}</Label>
                        <div className="flex items-center gap-2">
                            <Input
                                id="member-elo"
                                inputMode="numeric"
                                value={elo}
                                onChange={(event) => setElo(event.target.value)}
                                className="font-mono"
                            />
                            {valid && <RankBadge elo={Number(elo)} />}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={!valid || saving}>
                            {t("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export type MemberRights = {
    /** May change permissions and ratings. */
    canEdit: boolean;
    /** May remove members (organisation admins). */
    canRemove: boolean;
    /** Whether the viewer may hand out a given permission. */
    canGrant: (bit: number) => boolean;
};

export type MemberActions = {
    savePermissions: (member: OrganisationMemberWithInfo, permissions: bigint) => Promise<unknown>;
    saveElo: (member: OrganisationMemberWithInfo, elo: number) => Promise<unknown>;
    remove: (member: OrganisationMemberWithInfo) => Promise<unknown>;
};

const Actions = ({
    member,
    isSelf,
    rights,
    actions,
}: {
    member: OrganisationMemberWithInfo;
    isSelf: boolean;
    rights: MemberRights;
    actions: MemberActions;
}) => {
    const { t } = useTranslation();

    return (
        <span className="flex shrink-0 items-center justify-end">
            {/* nobody edits their own permissions */}
            {!isSelf && (
                <PermissionsDialog
                    trigger={
                        <IconAction label={t("organisations.manage.members.editPermissions")}>
                            <ShieldCheck />
                        </IconAction>
                    }
                    name={member.full_name}
                    names={OrganisationPermissionNames}
                    bits={OrganisationPermissions}
                    value={member.permissions}
                    canGrant={rights.canGrant}
                    onSave={(permissions) => actions.savePermissions(member, permissions)}
                />
            )}
            <EloDialog member={member} onSave={(elo) => actions.saveElo(member, elo)} />
            {rights.canRemove && (
                <ConfirmDialog
                    trigger={
                        <IconAction
                            label={t("organisations.manage.members.remove")}
                            className="hover:text-destructive"
                        >
                            <UserMinus />
                        </IconAction>
                    }
                    title={t("organisations.manage.members.removeTitle", {
                        name: member.full_name,
                    })}
                    description={t("organisations.manage.members.removeDescription")}
                    confirmLabel={t("organisations.manage.members.remove")}
                    onConfirm={() => actions.remove(member)}
                />
            )}
        </span>
    );
};

/**
 * What somebody may actually do here, spelled out from their permissions. Owning the
 * organisation grants nothing by itself on the server (older organisations have owners without
 * a single right), so an owner is summed up by their bits like everybody else.
 */
const useRightsSummary = (member: OrganisationMemberWithInfo) => {
    const { t } = useTranslation();
    const granted = grantedPermissions(member.permissions).filter((name) => name !== "VIEW");

    if (granted.includes("ADMIN")) return t("organisations.manage.members.everything");

    return granted.map((name) => t(`permissions.names.${name}`)).join(", ") || undefined;
};

/**
 * One person on the roster: who they are, what they are here (role, with the rights behind it),
 * how they rank, and — for whoever may — the three things that can be done to them. The owner
 * cannot be edited by anybody.
 */
export const MemberRow = ({
    member,
    organisation,
    role,
    isSelf,
    rights,
    actions,
}: {
    member: OrganisationMemberWithInfo;
    organisation: Organisation;
    role: MemberRole;
    isSelf: boolean;
    rights: MemberRights;
    actions: MemberActions;
}) => {
    const { t } = useTranslation();
    const summary = useRightsSummary(member);
    const editable = rights.canEdit && member.user_id !== organisation.owner;

    return (
        <li className={cn("flex items-center gap-3 px-3 py-2.5 sm:px-4", isSelf && "bg-accent/40")}>
            <UserAvatar name={member.full_name} className="size-9" fallbackClassName="text-xs" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] leading-tight font-medium">
                        {member.full_name}
                    </span>
                    {isSelf && (
                        <span className="text-muted-foreground shrink-0 rounded border px-1 text-[10px] font-medium uppercase">
                            {t("organisations.manage.members.you")}
                        </span>
                    )}
                </span>
                <span className="text-muted-foreground truncate text-xs" title={summary}>
                    <span className="font-mono">@{member.email_domain}</span>
                    {summary && <> · {summary}</>}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 pt-0.5 sm:hidden">
                    <RoleChip role={role} />
                    <RankBadge elo={member.elo} showElo />
                </span>
            </span>
            <span className="hidden w-28 shrink-0 sm:block">
                <RoleChip role={role} />
            </span>
            <span className="hidden w-36 shrink-0 sm:block">
                <RankBadge elo={member.elo} showElo />
            </span>
            {rights.canEdit && (
                <span className="flex w-24 shrink-0 justify-end">
                    {editable && (
                        <Actions
                            member={member}
                            isSelf={isSelf}
                            rights={rights}
                            actions={actions}
                        />
                    )}
                </span>
            )}
        </li>
    );
};
