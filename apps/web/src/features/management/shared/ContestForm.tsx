import { zodResolver } from "@hookform/resolvers/zod";
import type { Contest } from "@kontestis/models";
import { ChartNoAxesColumn, Globe, GraduationCap, History, Medal, Trophy } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { type Control, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import type { ContestFormValues } from "@/api/contests";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatDate, formatDateTime, formatSeconds, formatTime } from "@/lib/format";

/** `Date` -> value of an `<input type="datetime-local">` in the browser's time zone. */
export const toDateTimeLocal = (date: Date) => {
    const offset = date.getTimezoneOffset() * 60_000;

    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const HOUR = 3_600_000;
const MIN_DURATION = 10 * 60;
const MAX_DURATION = 30 * 24 * 60 * 60;

/** One-click lengths, in minutes: the usual lesson, round and final. */
const PRESETS = [90, 120, 180, 300];

/** Tomorrow at this hour, on the hour: a start nobody has to tidy up by hand. */
const defaultStart = () => new Date(Math.ceil((Date.now() + 24 * HOUR) / HOUR) * HOUR);

type Props = {
    mode: "create" | "edit";
    contest?: Contest;
    /** official contests need organisation (create) / site (edit) admin rights */
    canSetOfficial: boolean;
    /** exams aren't offered in the default organisation */
    canSetExam: boolean;
    pending: boolean;
    onSubmit: (values: ContestFormValues) => void;
    footer?: ReactNode;
};

type Fields = {
    name: string;
    start_time: string;
    hours: string | number;
    minutes: string | number;
    public: boolean;
    official: boolean;
    exam: boolean;
    show_leaderboard: boolean;
    show_ranks: boolean;
    past_contest: boolean;
};

type Flag = "public" | "official" | "exam" | "show_leaderboard" | "show_ranks" | "past_contest";

const durationOf = (hours: string | number, minutes: string | number) =>
    Number(hours) * 3600 + Number(minutes) * 60;

/**
 * The schedule read back the way everyone will see it: start → end in Zagreb time, which is
 * what the rest of Kontestis shows, whatever time zone the organiser's browser is in.
 */
const Runs = ({ control }: { control: Control<Fields> }) => {
    const { t } = useTranslation();
    const [startTime, hours, minutes] = useWatch({
        control,
        name: ["start_time", "hours", "minutes"],
    });
    const start = new Date(startTime);
    const duration = durationOf(hours, minutes);

    if (Number.isNaN(start.getTime()) || !Number.isFinite(duration) || duration <= 0) return null;

    const end = new Date(start.getTime() + duration * 1000);

    return (
        <p className="text-muted-foreground font-mono text-xs tabular-nums">
            {formatDateTime(start)}
            {" → "}
            {formatDate(start) === formatDate(end) ? formatTime(end) : formatDateTime(end)}
            {" · "}
            {formatSeconds(duration)}
            <span className="font-sans"> · {t("management.contestForm.zagrebTime")}</span>
        </p>
    );
};

const DurationPresets = ({
    control,
    onPick,
}: {
    control: Control<Fields>;
    onPick: (minutes: number) => void;
}) => {
    const { t } = useTranslation();
    const [hours, minutes] = useWatch({ control, name: ["hours", "minutes"] });
    const current = durationOf(hours, minutes);

    return (
        <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={t("management.contestForm.presets")}
        >
            {PRESETS.map((preset) => (
                <Button
                    key={preset}
                    type="button"
                    size="xs"
                    variant={current === preset * 60 ? "secondary" : "outline"}
                    className="font-mono tabular-nums"
                    onClick={() => onPick(preset)}
                >
                    {formatSeconds(preset * 60)}
                </Button>
            ))}
        </div>
    );
};

/**
 * Everything that defines a contest: what it is called, when it runs and how it behaves. Used
 * to create one (in a dialog) and to edit one (in the overview's settings), so it brings no
 * surface of its own — just fields, with the switches as one hairline-separated list.
 */
export const ContestForm = ({
    mode,
    contest,
    canSetOfficial,
    canSetExam,
    pending,
    onSubmit,
    footer,
}: Props) => {
    const { t } = useTranslation();

    // the input has no seconds, so it is compared with what it was filled with, not with the date
    const savedStart = contest && toDateTimeLocal(contest.start_time);

    const schema = z
        .object({
            name: z.string().trim().min(1, t("management.contestForm.nameRequired")),
            start_time: z.string().min(1),
            hours: z.coerce.number<string | number>().int().min(0),
            minutes: z.coerce.number<string | number>().int().min(0).max(59),
            public: z.boolean(),
            official: z.boolean(),
            exam: z.boolean(),
            show_leaderboard: z.boolean(),
            show_ranks: z.boolean(),
            past_contest: z.boolean(),
        })
        .superRefine((values, context) => {
            const duration = values.hours * 3600 + values.minutes * 60;

            if (duration < MIN_DURATION || duration > MAX_DURATION)
                context.addIssue({
                    code: "custom",
                    path: ["hours"],
                    message: t("management.contestForm.durationError"),
                });

            const start = new Date(values.start_time).getTime();

            if (Number.isNaN(start))
                return context.addIssue({
                    code: "custom",
                    path: ["start_time"],
                    message: t("errors.generic"),
                });

            const changed = values.start_time !== savedStart;

            if (changed && !values.past_contest && start <= Date.now())
                context.addIssue({
                    code: "custom",
                    path: ["start_time"],
                    message: t("management.contestForm.pastError"),
                });
        });

    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            name: contest?.name ?? "",
            start_time: savedStart ?? toDateTimeLocal(defaultStart()),
            hours: contest ? Math.floor(contest.duration_seconds / 3600) : 3,
            minutes: contest ? Math.floor((contest.duration_seconds % 3600) / 60) : 0,
            public: contest?.public ?? false,
            official: contest?.official ?? false,
            exam: contest?.exam ?? false,
            show_leaderboard: contest?.show_leaderboard_during_contest ?? true,
            show_ranks: contest?.show_ranks_on_leaderboard ?? true,
            past_contest: false,
        },
    });

    const submit = form.handleSubmit((values) =>
        onSubmit({
            name: values.name,
            start_time_millis:
                contest && values.start_time === savedStart
                    ? contest.start_time.getTime()
                    : new Date(values.start_time).getTime(),
            duration_seconds: values.hours * 3600 + values.minutes * 60,
            public: values.public,
            official: values.official,
            exam: values.exam,
            show_leaderboard: values.show_leaderboard,
            show_ranks: values.show_ranks,
            ...(mode === "create" ? { past_contest: values.past_contest } : {}),
        })
    );

    const pickDuration = (minutes: number) => {
        form.setValue("hours", Math.floor(minutes / 60), { shouldDirty: true });
        form.setValue("minutes", minutes % 60, { shouldDirty: true, shouldValidate: true });
    };

    const flags: {
        name: Flag;
        icon: ComponentType<{ className?: string }>;
        label: string;
        hint: string;
        show: boolean;
    }[] = [
        {
            name: "public",
            icon: Globe,
            label: t("management.contestForm.visibility"),
            hint: t("management.contestForm.visibilityHint"),
            show: true,
        },
        {
            name: "show_leaderboard",
            icon: ChartNoAxesColumn,
            label: t("management.contestForm.showLeaderboard"),
            hint: t("management.contestForm.showLeaderboardHint"),
            show: true,
        },
        {
            name: "show_ranks",
            icon: Medal,
            label: t("management.contestForm.showRanks"),
            hint: t("management.contestForm.showRanksHint"),
            show: true,
        },
        {
            name: "exam",
            icon: GraduationCap,
            label: t("management.contestForm.exam"),
            hint: t("management.contestForm.examHint"),
            show: canSetExam,
        },
        {
            name: "official",
            icon: Trophy,
            label: t("management.contestForm.official"),
            hint: t("management.contestForm.officialHint"),
            show: canSetOfficial,
        },
        {
            name: "past_contest",
            icon: History,
            label: t("management.contestForm.pastContest"),
            hint: t("management.contestForm.pastContestHint"),
            show: mode === "create",
        },
    ];

    const durationError = form.formState.errors.hours?.message;

    return (
        <Form {...form}>
            <form onSubmit={submit} className="flex flex-col gap-5">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("management.contestForm.name")}</FormLabel>
                            <FormControl>
                                <Input
                                    placeholder={t("management.contestForm.namePlaceholder")}
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <div className="flex flex-col gap-2">
                    <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
                        <FormField
                            control={form.control}
                            name="start_time"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("management.contestForm.startTime")}</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="datetime-local"
                                            className="font-mono tabular-nums"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <div className="flex flex-col gap-2">
                            <span className="text-sm leading-none font-medium">
                                {t("management.contestForm.duration")}
                            </span>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                <div className="flex items-center gap-1.5">
                                    <FormField
                                        control={form.control}
                                        name="hours"
                                        render={({ field }) => (
                                            <Input
                                                type="number"
                                                min={0}
                                                className="w-16 font-mono tabular-nums"
                                                aria-label={t("management.contestForm.hours")}
                                                aria-invalid={!!durationError}
                                                {...field}
                                                value={field.value as number}
                                            />
                                        )}
                                    />
                                    <span className="text-muted-foreground text-sm">h</span>
                                    <FormField
                                        control={form.control}
                                        name="minutes"
                                        render={({ field }) => (
                                            <Input
                                                type="number"
                                                min={0}
                                                max={59}
                                                className="w-16 font-mono tabular-nums"
                                                aria-label={t("management.contestForm.minutes")}
                                                aria-invalid={!!durationError}
                                                {...field}
                                                value={field.value as number}
                                            />
                                        )}
                                    />
                                    <span className="text-muted-foreground text-sm">m</span>
                                </div>
                                <DurationPresets control={form.control} onPick={pickDuration} />
                            </div>
                            {durationError && (
                                <p className="text-destructive text-sm">{durationError}</p>
                            )}
                        </div>
                    </div>
                    <Runs control={form.control} />
                </div>
                <div className="flex flex-col divide-y border-y">
                    {flags
                        .filter((flag) => flag.show)
                        .map(({ name, icon: Icon, label, hint }) => (
                            <FormField
                                key={name}
                                control={form.control}
                                name={name}
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-center gap-3 py-2.5">
                                        <Icon className="text-muted-foreground size-4 shrink-0" />
                                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                            <FormLabel>{label}</FormLabel>
                                            <FormDescription className="text-xs">
                                                {hint}
                                            </FormDescription>
                                        </div>
                                        <FormControl>
                                            <Switch
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                            />
                                        </FormControl>
                                    </FormItem>
                                )}
                            />
                        ))}
                </div>
                <div className="flex items-center justify-end gap-2">
                    {footer}
                    <Button
                        type="submit"
                        disabled={pending || (mode === "edit" && !form.formState.isDirty)}
                    >
                        {mode === "create"
                            ? t("management.contestForm.submitCreate")
                            : t("management.contestForm.submitSave")}
                    </Button>
                </div>
            </form>
        </Form>
    );
};
