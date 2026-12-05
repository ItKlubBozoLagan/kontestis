import { formatDuration as formatDurationMillis } from "@kontestis/utils";

// Contest times are always displayed in Croatian time, like the rest of Kontestis.
const dateTime = new Intl.DateTimeFormat("hr-HR", {
    timeZone: "Europe/Zagreb",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

const dateOnly = new Intl.DateTimeFormat("hr-HR", {
    timeZone: "Europe/Zagreb",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

export const formatDateTime = (date: Date) => dateTime.format(date);
export const formatDate = (date: Date) => dateOnly.format(date);

/** "3h 20m" style duration. */
export const formatDuration = (millis: number) => formatDurationMillis(Math.max(0, millis)) || "0s";

export const formatSeconds = (seconds: number) => formatDuration(seconds * 1000);

export const formatPercent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`;

const zagreb = (options: Intl.DateTimeFormatOptions, locale = "hr-HR") =>
    new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zagreb", ...options });

const dayOfMonth = zagreb({ day: "numeric" }, "en-GB");
const timeOnly = zagreb({ hour: "2-digit", minute: "2-digit" });

/** Day of the month in Croatian time, e.g. "15". */
export const formatDay = (date: Date) => dayOfMonth.format(date);

/** "22:19" in Croatian time. */
export const formatTime = (date: Date) => timeOnly.format(date);

const intlLocale = (language: string) => (language.startsWith("hr") ? "hr-HR" : "en-GB");

/** Short month name in the UI language, e.g. "Nov" / "stu". */
export const formatMonthShort = (date: Date, language: string) =>
    zagreb({ month: "short" }, intlLocale(language)).format(date).replace(".", "");

/** "November 2026" / "studeni 2026." in the UI language. */
export const formatMonthYear = (date: Date, language: string) =>
    zagreb({ month: "long", year: "numeric" }, intlLocale(language)).format(date);

/** Stable "2026-11" key of a date's month in Croatian time. */
export const monthKey = (date: Date) =>
    zagreb({ year: "numeric", month: "2-digit" }, "en-CA").format(date);
