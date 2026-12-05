import {
    type AdminPermissionKeys,
    AdminPermissionNames,
    AdminPermissions,
    type AdminUserListItem,
} from "@kontestis/models";
import { Minus, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { grantPermission, hasPermission, removePermission } from "permissio";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { UserAvatar } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Action = "view" | "add" | "edit" | "delete";
type Area = "users" | "contests" | "alerts" | "organisations";

const ACTIONS: Action[] = ["view", "add", "edit", "delete"];

/** The site permissions as what they are: four areas, and what may be done in each. */
const MATRIX: { area: Area; keys: Partial<Record<Action, AdminPermissionKeys>> }[] = [
    { area: "users", keys: { view: "VIEW_USER", edit: "EDIT_USER", delete: "DELETE_USER" } },
    {
        area: "contests",
        keys: {
            view: "VIEW_CONTEST",
            add: "ADD_CONTEST",
            edit: "EDIT_CONTEST",
            delete: "DELETE_CONTEST",
        },
    },
    { area: "alerts", keys: { add: "ADD_ALERTS", edit: "EDIT_ALERTS", delete: "DELETE_ALERTS" } },
    {
        area: "organisations",
        keys: {
            view: "VIEW_ORGANISATIONS",
            edit: "EDIT_ORGANISATIONS",
            delete: "DELETE_ORGANISATIONS",
        },
    },
];

const placed = new Set<AdminPermissionKeys>([
    "ADMIN",
    ...MATRIX.flatMap((row) => Object.values(row.keys)),
]);

// a permission added to the model later still has to be reachable, even without a cell
const UNPLACED = AdminPermissionNames.filter((name) => !placed.has(name));

type Editor = {
    draft: bigint;
    /** Everything is implied, so the individual boxes are shown ticked and locked. */
    admin: boolean;
    canGrant: (bit: AdminPermissions) => boolean;
    toggle: (key: AdminPermissionKeys, on: boolean) => void;
};

const Box = ({ name, editor }: { name: AdminPermissionKeys; editor: Editor }) => {
    const { t } = useTranslation();
    const bit = AdminPermissions[name];

    return (
        <Checkbox
            aria-label={t(`permissions.names.${name}`)}
            title={t(`permissions.names.${name}`)}
            checked={editor.admin || hasPermission(editor.draft, bit)}
            disabled={editor.admin || !editor.canGrant(bit)}
            onCheckedChange={(checked) => editor.toggle(name, checked === true)}
        />
    );
};

const Matrix = ({ editor }: { editor: Editor }) => {
    const { t } = useTranslation();

    return (
        <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
                <thead className="bg-muted/40">
                    <tr className="border-b">
                        <th className="w-full" />
                        {ACTIONS.map((action) => (
                            <th key={action} scope="col" className="eyebrow px-2.5 py-2 sm:px-3.5">
                                {t(`admin.permissions.actions.${action}`)}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {MATRIX.map((row) => (
                        <tr key={row.area}>
                            <th scope="row" className="px-3 py-2.5 text-left font-medium">
                                {t(`admin.permissions.areas.${row.area}`)}
                            </th>
                            {ACTIONS.map((action) => {
                                const name = row.keys[action];

                                return (
                                    <td key={action} className="py-2.5 text-center align-middle">
                                        {name ? (
                                            <Box name={name} editor={editor} />
                                        ) : (
                                            <span className="text-muted-foreground/50">·</span>
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
            {UNPLACED.length > 0 && (
                <ul className="flex flex-col gap-2 border-t px-3 py-2.5">
                    {UNPLACED.map((name) => (
                        <li key={name}>
                            <label className="flex items-center gap-2 text-sm">
                                <Box name={name} editor={editor} />
                                {t(`permissions.names.${name}`, { defaultValue: name })}
                            </label>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

/** What saving would actually do, in words, so nothing is granted or taken away by accident. */
const Changes = ({ before, after }: { before: bigint; after: bigint }) => {
    const { t } = useTranslation();
    const changed = (on: boolean) =>
        AdminPermissionNames.filter(
            (name) =>
                hasPermission(after, AdminPermissions[name]) === on &&
                hasPermission(before, AdminPermissions[name]) !== on
        ).map((name) => t(`permissions.names.${name}`));
    const granted = changed(true);
    const revoked = changed(false);

    if (granted.length + revoked.length === 0)
        return <p className="text-muted-foreground text-xs">{t("admin.permissions.unchanged")}</p>;

    return (
        <ul className="flex flex-col gap-1 text-xs">
            {granted.length > 0 && (
                <li className="flex items-start gap-1.5">
                    <Plus className="text-ok mt-px size-3.5 shrink-0" />
                    <span>
                        <span className="font-medium">{t("admin.permissions.granting")}</span>{" "}
                        <span className="text-muted-foreground">{granted.join(", ")}</span>
                    </span>
                </li>
            )}
            {revoked.length > 0 && (
                <li className="flex items-start gap-1.5">
                    <Minus className="text-bad mt-px size-3.5 shrink-0" />
                    <span>
                        <span className="font-medium">{t("admin.permissions.revoking")}</span>{" "}
                        <span className="text-muted-foreground">{revoked.join(", ")}</span>
                    </span>
                </li>
            )}
        </ul>
    );
};

const Form = ({
    user,
    canGrant,
    onSave,
    onClose,
}: {
    user: AdminUserListItem;
    canGrant: (bit: AdminPermissions) => boolean;
    onSave: (permissions: bigint) => Promise<unknown>;
    onClose: () => void;
}) => {
    const { t } = useTranslation();
    const before = BigInt(user.permissions);
    const [draft, setDraft] = useState(before);
    const [confirming, setConfirming] = useState(false);
    const [saving, setSaving] = useState(false);

    const admin = hasPermission(draft, AdminPermissions.ADMIN);
    const promoting = admin && !hasPermission(before, AdminPermissions.ADMIN);

    const toggle = (key: AdminPermissionKeys, on: boolean) => {
        setConfirming(false);
        setDraft((previous) =>
            BigInt(
                on
                    ? grantPermission(previous, AdminPermissions[key])
                    : removePermission(previous, AdminPermissions[key])
            )
        );
    };

    const save = async () => {
        // handing over the whole site takes a second, explicit yes
        if (promoting && !confirming) return setConfirming(true);

        setSaving(true);

        try {
            await onSave(draft);
            onClose();
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <label
                className={cn(
                    "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 rounded-lg border px-3 py-2.5",
                    admin && "border-bad/40 bg-bad/10"
                )}
            >
                <Switch
                    className="row-span-2 mt-0.5"
                    checked={admin}
                    disabled={!canGrant(AdminPermissions.ADMIN)}
                    onCheckedChange={(checked) => toggle("ADMIN", checked)}
                />
                <span className="flex items-center gap-1.5 text-sm font-medium">
                    <ShieldCheck className={cn("size-4", admin && "text-bad")} />
                    {t("admin.permissions.administrator")}
                </span>
                <span className="text-muted-foreground col-start-2 text-xs">
                    {t("admin.permissions.administratorHint")}
                </span>
            </label>
            <Matrix editor={{ draft, admin, canGrant, toggle }} />
            {confirming ? (
                <p role="alert" className="text-bad flex items-start gap-2 text-sm font-medium">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    {t("admin.permissions.promoteConfirm", { name: user.full_name })}
                </p>
            ) : (
                <Changes before={before} after={draft} />
            )}
            <DialogFooter>
                <Button
                    variant="outline"
                    disabled={saving}
                    onClick={confirming ? () => setConfirming(false) : onClose}
                >
                    {confirming ? t("common.back") : t("common.cancel")}
                </Button>
                <Button
                    variant={promoting ? "destructive" : "default"}
                    disabled={saving || draft === before}
                    onClick={save}
                >
                    {confirming
                        ? t("admin.permissions.promoteYes")
                        : promoting
                        ? t("admin.permissions.promote")
                        : t("common.save")}
                </Button>
            </DialogFooter>
        </>
    );
};

/**
 * Site permissions of one user. Instead of fourteen loose checkboxes: the administrator
 * switch on its own (it implies everything and is confirmed twice), the rest as a grid of
 * area × action, and a plain-words summary of what saving will grant and revoke.
 */
export const UserPermissionsDialog = ({
    user,
    canGrant,
    onSave,
    onClose,
}: {
    /** The user being edited; the dialog is open while this is set. */
    user: AdminUserListItem | null;
    /** Permissions the editor may toggle; others are shown read-only. */
    canGrant: (bit: AdminPermissions) => boolean;
    onSave: (user: AdminUserListItem, permissions: bigint) => Promise<unknown>;
    onClose: () => void;
}) => {
    const { t } = useTranslation();
    // the dialog fades out after `user` is cleared: keep showing who it was about meanwhile
    const [shown, setShown] = useState(user);

    if (user && user !== shown) setShown(user);

    return (
        <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                {shown && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("admin.permissions.title")}</DialogTitle>
                            <DialogDescription asChild>
                                <div className="flex items-center gap-2.5 text-left">
                                    <UserAvatar
                                        name={shown.full_name}
                                        src={shown.picture_url}
                                        className="size-8"
                                    />
                                    <span className="flex min-w-0 flex-col">
                                        <span className="text-foreground truncate text-sm font-medium">
                                            {shown.full_name}
                                        </span>
                                        <span className="truncate text-xs">{shown.email}</span>
                                    </span>
                                </div>
                            </DialogDescription>
                        </DialogHeader>
                        <Form
                            key={shown.id.toString()}
                            user={shown}
                            canGrant={canGrant}
                            onSave={(permissions) => onSave(shown, permissions)}
                            onClose={onClose}
                        />
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
};
