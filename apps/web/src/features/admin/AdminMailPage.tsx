import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, MailCheck, Send, UserRound } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";

import { useCurrentUser } from "@/api/auth";
import { useSendMail } from "@/api/notifications";
import { userQueries } from "@/api/users";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { FIRST_PAGE, formatCount } from "@/features/admin/parts";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// the backend swaps this for each recipient's name, in the subject and in the text
const NAME = "{user}";

const defaults = { subject: "", text: "", contestAnnouncement: false, debugMode: true };

type Values = typeof defaults;

// numeric entities, so no character that could open a tag or an attribute survives
const escapeHtml = (value: string) =>
    value.replace(/["&'<>]/g, (character) => `&#${character.codePointAt(0)};`);

/** The mail body the way the backend assembles it: the text is HTML, line breaks are kept. */
const previewDocument = (text: string, name: string, preface: string) =>
    `<!doctype html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>body{font:14px/1.55 system-ui,sans-serif;margin:14px 16px}.preface{opacity:.55;font-size:12px;margin:0 0 14px}</style></head><body><p class="preface">${escapeHtml(
        preface
    )}</p><div><p>${text
        .replaceAll(NAME, escapeHtml(name))
        .replaceAll("\n", "<br/>")}</p></div></body></html>`;

/**
 * What one recipient will receive, with their name filled in. The text is HTML, so it is
 * rendered — in a sandboxed frame that cannot run scripts or touch this page.
 */
const Preview = ({ subject, text, name }: { subject: string; text: string; name: string }) => {
    const { t } = useTranslation();
    const preface = t("admin.mail.preview.preface");
    const document = useMemo(() => previewDocument(text, name, preface), [text, name, preface]);

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <h2 className="eyebrow px-1">{t("admin.mail.preview.title")}</h2>
            <div className="panel overflow-hidden">
                <dl className="divide-y text-sm">
                    <div className="flex gap-3 px-4 py-2.5">
                        <dt className="text-muted-foreground w-16 shrink-0">
                            {t("admin.mail.preview.to")}
                        </dt>
                        <dd className="min-w-0 truncate">{name}</dd>
                    </div>
                    <div className="flex gap-3 px-4 py-2.5">
                        <dt className="text-muted-foreground w-16 shrink-0">
                            {t("admin.mail.subject")}
                        </dt>
                        <dd
                            className={cn(
                                "min-w-0 font-medium break-words",
                                !subject && "text-muted-foreground font-normal"
                            )}
                        >
                            {subject.replaceAll(NAME, name) || t("admin.mail.preview.noSubject")}
                        </dd>
                    </div>
                </dl>
                <iframe
                    title={t("admin.mail.preview.title")}
                    sandbox=""
                    srcDoc={document}
                    className="h-72 w-full border-t"
                />
            </div>
            <p className="text-muted-foreground px-1 text-xs">{t("admin.mail.preview.hint")}</p>
        </section>
    );
};

const Choice = ({
    value,
    title,
    hint,
    danger = false,
}: {
    value: string;
    title: string;
    hint: string;
    danger?: boolean;
}) => (
    <label
        className={cn(
            "grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-0.5 rounded-lg border px-3 py-2.5 transition-colors",
            danger
                ? "has-[[data-state=checked]]:border-bad/50 has-[[data-state=checked]]:bg-bad/10"
                : "has-[[data-state=checked]]:border-primary/50 has-[[data-state=checked]]:bg-accent/50"
        )}
    >
        <RadioGroupItem value={value} className="row-span-2 mt-0.5" />
        <span className="text-sm font-medium">{title}</span>
        <span className="text-muted-foreground col-start-2 text-xs">{hint}</span>
    </label>
);

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
    <section className="flex flex-col gap-2">
        <h2 className="eyebrow px-1">{label}</h2>
        {children}
    </section>
);

/**
 * The one action in the product that cannot be walked back and reaches everyone's inbox. The
 * dialog restates what is about to go out and to how many people, and the button only wakes
 * up once a word has been typed — a stray Enter must not send a thousand emails.
 */
const SendForReal = ({
    disabled,
    subject,
    audience,
    onConfirm,
}: {
    disabled: boolean;
    subject: string;
    audience: string;
    onConfirm: () => Promise<unknown>;
}) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState("");
    const [pending, setPending] = useState(false);
    const word = t("admin.mail.real.word");

    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setTyped("");
            }}
        >
            <AlertDialogTrigger asChild>
                <Button type="button" variant="destructive" disabled={disabled}>
                    <Send />
                    {t("admin.mail.real.button")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("admin.mail.real.title")}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t("admin.mail.real.description")}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <dl className="divide-y rounded-lg border text-sm">
                    <div className="flex gap-3 px-3 py-2">
                        <dt className="text-muted-foreground w-24 shrink-0">
                            {t("admin.mail.subject")}
                        </dt>
                        <dd className="min-w-0 font-medium break-words">{subject}</dd>
                    </div>
                    <div className="flex gap-3 px-3 py-2">
                        <dt className="text-muted-foreground w-24 shrink-0">
                            {t("admin.mail.recipients")}
                        </dt>
                        <dd className="min-w-0">{audience}</dd>
                    </div>
                </dl>
                <label className="flex flex-col gap-1.5 text-sm">
                    {t("admin.mail.real.type", { word })}
                    <Input
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        className="font-mono"
                    />
                </label>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                        disabled={pending || typed.trim().toUpperCase() !== word}
                        className={buttonVariants({ variant: "destructive" })}
                        onClick={async (event) => {
                            event.preventDefault();
                            setPending(true);

                            try {
                                await onConfirm();
                                setOpen(false);
                            } catch {
                                // the MutationCache toasts the error; the dialog stays open
                            } finally {
                                setPending(false);
                            }
                        }}
                    >
                        {t("admin.mail.real.confirm")}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};

/**
 * Mail to every user. Written on the left, seen on the right as one recipient will get it.
 * Two decisions are made explicit instead of hiding in switches: who it reaches (people may
 * have opted down to contest mail only) and whether this is a test run — the default — or
 * the real thing. A test run keeps the draft, so the checked mail is the mail that goes out.
 */
export const AdminMailPage = () => {
    const { t } = useTranslation();
    const user = useCurrentUser();
    const sendMail = useSendMail();
    const body = useRef<HTMLTextAreaElement | null>(null);
    const [testedAt, setTestedAt] = useState<Date>();
    const { data: users } = useQuery(userQueries.search(FIRST_PAGE));
    const schema = useMemo(
        () =>
            z.object({
                subject: z.string().trim().min(1),
                text: z.string().trim().min(1),
                contestAnnouncement: z.boolean(),
                debugMode: z.boolean(),
            }),
        []
    );
    const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });
    const [subject, text, contestAnnouncement, debugMode] = form.watch([
        "subject",
        "text",
        "contestAnnouncement",
        "debugMode",
    ]);

    const incomplete = !subject.trim() || !text.trim();
    const audience = t(
        contestAnnouncement
            ? "admin.mail.audience.contestSummary"
            : "admin.mail.audience.allSummary",
        { count: users?.total ?? 0, total: users ? formatCount(users.total) : "…" }
    );

    const insertName = () => {
        const element = body.current;
        const value = form.getValues("text");
        const start = element?.selectionStart ?? value.length;
        const end = element?.selectionEnd ?? value.length;

        form.setValue("text", value.slice(0, start) + NAME + value.slice(end), {
            shouldDirty: true,
        });
        requestAnimationFrame(() => {
            element?.focus();
            element?.setSelectionRange(start + NAME.length, start + NAME.length);
        });
    };

    const send = form.handleSubmit((values) =>
        sendMail.mutateAsync(values, {
            onSuccess: () => {
                if (values.debugMode) {
                    // the draft stays: what was just checked is what should go out next
                    setTestedAt(new Date());
                    toast.success(t("admin.mail.test.started"));
                } else {
                    setTestedAt(undefined);
                    form.reset(defaults);
                    toast.success(t("admin.mail.real.started"));
                }
            },
        })
    );

    return (
        <Form {...form}>
            <form
                className="grid w-full gap-6 lg:grid-cols-2"
                onSubmit={(event) => event.preventDefault()}
            >
                <div className="flex min-w-0 flex-col gap-6">
                    <Group label={t("admin.mail.message")}>
                        <div className="panel flex flex-col gap-4 p-4">
                            <FormField
                                control={form.control}
                                name="subject"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t("admin.mail.subject")}</FormLabel>
                                        <FormControl>
                                            <Input autoComplete="off" {...field} />
                                        </FormControl>
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="text"
                                render={({ field }) => (
                                    <FormItem>
                                        <div className="flex items-center justify-between gap-2">
                                            <FormLabel>{t("admin.mail.text")}</FormLabel>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="xs"
                                                onClick={insertName}
                                            >
                                                <UserRound />
                                                {t("admin.mail.insertName")}
                                            </Button>
                                        </div>
                                        <FormControl>
                                            <Textarea
                                                className="min-h-56"
                                                {...field}
                                                ref={(element) => {
                                                    field.ref(element);
                                                    body.current = element;
                                                }}
                                            />
                                        </FormControl>
                                        <FormDescription>
                                            {t("admin.mail.textHint", { placeholder: NAME })}
                                        </FormDescription>
                                    </FormItem>
                                )}
                            />
                        </div>
                    </Group>
                    <Group label={t("admin.mail.audience.title")}>
                        <RadioGroup
                            value={contestAnnouncement ? "contest" : "all"}
                            onValueChange={(value) =>
                                form.setValue("contestAnnouncement", value === "contest")
                            }
                            className="grid gap-2 sm:grid-cols-2"
                        >
                            <Choice
                                value="all"
                                title={t("admin.mail.audience.all")}
                                hint={t("admin.mail.audience.allHint")}
                            />
                            <Choice
                                value="contest"
                                title={t("admin.mail.audience.contest")}
                                hint={t("admin.mail.audience.contestHint")}
                            />
                        </RadioGroup>
                    </Group>
                    <Group label={t("admin.mail.delivery")}>
                        <RadioGroup
                            value={debugMode ? "test" : "real"}
                            onValueChange={(value) => form.setValue("debugMode", value === "test")}
                            className="grid gap-2 sm:grid-cols-2"
                        >
                            <Choice
                                value="test"
                                title={t("admin.mail.test.title")}
                                hint={t("admin.mail.test.hint")}
                            />
                            <Choice
                                value="real"
                                title={t("admin.mail.real.option")}
                                hint={t("admin.mail.real.hint")}
                                danger
                            />
                        </RadioGroup>
                    </Group>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-muted-foreground min-w-0 flex-1 text-sm">{audience}</p>
                        {debugMode ? (
                            <ConfirmDialog
                                trigger={
                                    <Button
                                        type="button"
                                        disabled={incomplete || sendMail.isPending}
                                    >
                                        <FlaskConical />
                                        {t("admin.mail.test.button")}
                                    </Button>
                                }
                                title={t("admin.mail.test.confirmTitle")}
                                description={t("admin.mail.test.confirmDescription")}
                                confirmLabel={t("admin.mail.test.button")}
                                destructive={false}
                                onConfirm={send}
                            />
                        ) : (
                            <SendForReal
                                disabled={incomplete || sendMail.isPending}
                                subject={subject.trim()}
                                audience={audience}
                                onConfirm={send}
                            />
                        )}
                    </div>
                    {testedAt && (
                        <p
                            role="status"
                            className="border-ok/35 bg-ok/10 animate-rise flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm"
                        >
                            <MailCheck className="text-ok mt-0.5 size-4 shrink-0" />
                            {t("admin.mail.test.done", { time: formatTime(testedAt) })}
                        </p>
                    )}
                </div>
                <div className="min-w-0 lg:sticky lg:top-16 lg:self-start">
                    <Preview subject={subject.trim()} text={text} name={user.full_name} />
                </div>
            </form>
        </Form>
    );
};
