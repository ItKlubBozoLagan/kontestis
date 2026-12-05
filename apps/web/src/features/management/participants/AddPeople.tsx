import { zodResolver } from "@hookform/resolvers/zod";
import type { Contest } from "@kontestis/models";
import { KeyRound, Lock, Mail, Ticket, UserPlus } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";

import { useAddContestParticipant } from "@/api/extra-management";
import { HttpError } from "@/api/http";
import { CopyButton } from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    type TemporaryAccounts,
    TemporaryAccountsButton,
} from "@/features/management/participants/BulkTemporaryUsers";
import type { ContestPhase } from "@/lib/contest";
import { cn } from "@/lib/utils";

/** Why adding someone failed, told apart by status: no such account, or already a member. */
const failure = (error: unknown) =>
    error instanceof HttpError && error.status === 404
        ? "management.participants.add.unknown"
        : error instanceof HttpError && error.status === 409
        ? "management.participants.add.already"
        : "management.participants.add.failed";

const ByEmail = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();
    const add = useAddContestParticipant(contestId);
    const form = useForm({
        resolver: zodResolver(z.object({ email: z.email() })),
        defaultValues: { email: "" },
    });

    return (
        <Form {...form}>
            <form
                className="flex items-start gap-2"
                onSubmit={form.handleSubmit(({ email }) =>
                    add.mutate(email.trim().toLowerCase(), {
                        onSuccess: () => {
                            form.reset();
                            toast.success(t("management.participants.add.added"));
                        },
                        onError: (error) => form.setError("email", { message: t(failure(error)) }),
                    })
                )}
            >
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem className="min-w-0 flex-1">
                            <FormControl>
                                <Input
                                    type="email"
                                    autoComplete="off"
                                    placeholder={t("management.participants.add.placeholder")}
                                    aria-label={t("management.participants.add.email")}
                                    className="h-8"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" size="sm" disabled={add.isPending}>
                    <UserPlus />
                    {t("management.participants.add.submit")}
                </Button>
            </form>
        </Form>
    );
};

const Way = ({
    icon: Icon,
    title,
    hint,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    title: string;
    hint: string;
    children: ReactNode;
}) => (
    <div className="flex min-w-0 flex-col gap-2 p-4">
        <h2 className="eyebrow flex items-center gap-1.5">
            <Icon className="size-3.5" />
            {title}
        </h2>
        {children}
        <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
);

// spelled out, so Tailwind sees the class names
const columns = ["", "", "md:grid-cols-2", "md:grid-cols-3"];

/**
 * The ways into a contest, side by side: put a known account in by email, hand out the invite
 * code and let people join themselves, or (site admins) make temporary accounts for a room
 * without any. After the contest nobody can be added or join, which is said here instead of
 * failing on submit.
 */
export const AddPeople = ({
    contest,
    phase,
    canAdd,
    accounts,
}: {
    contest: Contest;
    phase: ContestPhase;
    canAdd: boolean;
    /** The temporary-accounts flow, for site admins (it is their tool). */
    accounts?: TemporaryAccounts;
}) => {
    const { t } = useTranslation();

    if (phase === "finished")
        return (
            <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-dashed px-4 py-2.5 text-sm">
                <p className="flex min-w-0 items-center gap-2">
                    <Lock className="size-4 shrink-0" />
                    {t("management.participants.add.closed")}
                </p>
                {accounts && <TemporaryAccountsButton flow={accounts} />}
            </div>
        );

    const ways = Number(canAdd) + 1 + Number(!!accounts);

    return (
        <section
            className={cn("panel grid divide-y md:divide-x md:divide-y-0", columns[ways])}
            aria-label={t("management.participants.add.label")}
        >
            {canAdd && (
                <Way
                    icon={Mail}
                    title={t("management.participants.add.title")}
                    hint={t("management.participants.add.hint")}
                >
                    <ByEmail contestId={contest.id} />
                </Way>
            )}
            <Way
                icon={Ticket}
                title={t("management.participants.invite.title")}
                hint={t("management.participants.invite.hint")}
            >
                <div className="flex items-center gap-2">
                    <code className="bg-muted flex h-8 min-w-0 flex-1 items-center rounded-md border px-3 font-mono text-sm font-semibold tracking-[0.2em]">
                        <span className="truncate">{contest.join_code}</span>
                    </code>
                    <CopyButton value={contest.join_code} />
                </div>
            </Way>
            {accounts && (
                <Way
                    icon={KeyRound}
                    title={t("management.participants.bulk.title")}
                    hint={t("management.participants.bulk.hint")}
                >
                    <TemporaryAccountsButton
                        flow={accounts}
                        label={t("management.participants.bulk.create")}
                        className="h-8 w-full justify-start"
                    />
                </Way>
            )}
        </section>
    );
};
