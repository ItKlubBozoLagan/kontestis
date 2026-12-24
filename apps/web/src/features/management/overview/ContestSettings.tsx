import type { Contest } from "@kontestis/models";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RotateCcw, Settings2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { useCurrentUser } from "@/api/auth";
import { useCopyContest, useRotateJoinCode, useUpdateContest } from "@/api/contests";
import { organisationQueries } from "@/api/organisations";
import { CopyButton } from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ContestForm } from "@/features/management/shared/ContestForm";
import { useContestAccess } from "@/hooks/useContestAccess";
import { useContestPhase } from "@/lib/clock";
import { isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useOrganisationStore } from "@/stores/organisation";

/**
 * The code participants type on their dashboard to get into the contest, big enough to be read
 * out or projected. Editors can replace it, which stops the old one from working.
 */
export const InviteCode = ({ contest, className }: { contest: Contest; className?: string }) => {
    const { t } = useTranslation();
    const { canEdit } = useContestAccess(contest);
    const rotate = useRotateJoinCode(contest.id);
    const over = useContestPhase(contest) === "finished";
    const code = rotate.data?.code ?? contest.join_code;

    return (
        <section className={cn("panel flex flex-col gap-3 p-4", className)}>
            <h2 className="eyebrow">{t("management.overview.invite.title")}</h2>
            <div className="flex items-center gap-2">
                <code className="bg-muted min-w-0 flex-1 truncate rounded-lg border px-3 py-2 text-center font-mono text-xl font-semibold tracking-[0.2em] select-all">
                    {code}
                </code>
                <CopyButton value={code} />
                {canEdit && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-8"
                                disabled={rotate.isPending}
                                aria-label={t("management.overview.invite.rotate")}
                                onClick={() =>
                                    rotate.mutate(undefined, {
                                        onSuccess: () =>
                                            toast.success(t("management.overview.invite.rotated")),
                                    })
                                }
                            >
                                <RotateCcw
                                    className={rotate.isPending ? "animate-spin" : undefined}
                                />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("management.overview.invite.rotate")}</TooltipContent>
                    </Tooltip>
                )}
            </div>
            <p className="text-muted-foreground text-xs">
                {t(
                    over
                        ? "management.overview.invite.expired"
                        : contest.public
                        ? "management.overview.invite.public"
                        : "management.overview.invite.private"
                )}
            </p>
        </section>
    );
};

/** Duplicates the whole contest, problems and tests included, into any of the viewer's organisations. */
export const CloneContest = ({ contestId }: { contestId: bigint }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const select = useOrganisationStore((state) => state.select);
    const currentOrganisation = useOrganisationStore((state) => state.organisationId);
    const { data: organisations = [] } = useQuery(organisationQueries.all());
    const [target, setTarget] = useState(currentOrganisation ?? "1");
    const copy = useCopyContest(contestId);

    return (
        <section className="panel flex flex-col gap-3 p-4">
            <h2 className="eyebrow">{t("management.overview.clone.title")}</h2>
            <p className="text-muted-foreground text-sm">
                {t("management.overview.clone.description")}
            </p>
            <div className="flex gap-2">
                <Select value={target} onValueChange={setTarget}>
                    <SelectTrigger
                        className="min-w-0 flex-1"
                        aria-label={t("management.overview.clone.organisation")}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {organisations.map((organisation) => (
                            <SelectItem
                                key={organisation.id.toString()}
                                value={organisation.id.toString()}
                            >
                                {organisation.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Button
                    variant="outline"
                    disabled={copy.isPending}
                    onClick={() =>
                        copy.mutate(target, {
                            onSuccess: (contest) => {
                                toast.success(t("management.overview.clone.done"));
                                select(target);
                                navigate(`/management/${contest.id}/overview`);
                            },
                        })
                    }
                >
                    {t("management.overview.clone.submit")}
                </Button>
            </div>
        </section>
    );
};

/** Name, schedule and flags of the contest. Read-only (the save button stays off) without edit rights. */
export const SettingsForm = ({ contest, className }: { contest: Contest; className?: string }) => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const { canEdit } = useContestAccess(contest);
    const update = useUpdateContest(contest.id);
    const organisationId = useOrganisationStore((state) => state.organisationId);

    return (
        <section className={cn("panel flex flex-col gap-4 p-4", className)}>
            <h2 className="eyebrow">{t("management.contestForm.editTitle")}</h2>
            <ContestForm
                key={`${contest.name}-${contest.start_time.getTime()}-${contest.duration_seconds}-${
                    contest.public
                }-${contest.official}-${contest.exam}-${contest.show_leaderboard_during_contest}-${
                    contest.show_ranks_on_leaderboard
                }`}
                mode="edit"
                contest={contest}
                canSetExam={organisationId !== "1" || contest.exam}
                canSetOfficial={isAdmin(user)}
                pending={update.isPending || !canEdit}
                onSubmit={(values) =>
                    update.mutate(values, {
                        onSuccess: () => toast.success(t("management.contestForm.saved")),
                    })
                }
            />
        </section>
    );
};

/** The form next to the invite code and copying: the layout of the folded settings. */
const ContestSettings = ({ contest }: { contest: Contest }) => (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-5">
        <SettingsForm contest={contest} />
        <div className="flex flex-col gap-4 lg:gap-5">
            <InviteCode contest={contest} />
            <CloneContest contestId={contest.id} />
        </div>
    </div>
);

/**
 * The settings, folded away: while a contest runs or once it is over they are rarely needed,
 * so they wait behind one row at the bottom of the overview instead of pushing it down.
 */
export const FoldedSettings = ({ contest }: { contest: Contest }) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);

    return (
        <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-4 lg:gap-5">
            <CollapsibleTrigger asChild>
                <button
                    type="button"
                    className="panel hover:bg-muted/50 focus-visible:ring-ring flex w-full items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-2"
                >
                    <Settings2 className="text-muted-foreground size-4 shrink-0" />
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
                        <span className="text-sm font-medium">
                            {t("management.overview.settings.title")}
                        </span>
                        <span className="text-muted-foreground truncate text-xs">
                            {t("management.overview.settings.hint")}
                        </span>
                    </span>
                    <ChevronDown
                        className={cn(
                            "text-muted-foreground size-4 shrink-0 transition-transform",
                            open && "rotate-180"
                        )}
                    />
                </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <ContestSettings contest={contest} />
            </CollapsibleContent>
        </Collapsible>
    );
};
