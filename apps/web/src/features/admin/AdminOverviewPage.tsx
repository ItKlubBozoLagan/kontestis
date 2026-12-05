import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type StatisticRange, statsQueries } from "@/api/stats";
import { Toggle } from "@/components/ui/toggle";
import { RangeToggle, TrendPanel } from "@/features/admin/charts";
import { LiveNow } from "@/features/admin/LiveNow";
import { SystemBoard } from "@/features/admin/SystemBoard";

/**
 * Is the site being used? Requests and logins over one shared range, so the two can be read
 * against each other, each judged against the period before.
 */
const Trends = () => {
    const { t } = useTranslation();
    const [range, setRange] = useState<StatisticRange>("24h");
    const [unique, setUnique] = useState(false);
    const [newLogins, setNewLogins] = useState(false);

    return (
        <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="eyebrow">{t("admin.trends.title")}</h2>
                <RangeToggle value={range} onChange={setRange} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                <TrendPanel
                    title={t("admin.trends.activity")}
                    unit={t("admin.trends.requests")}
                    range={range}
                    query={statsQueries.adminActivity(range)}
                    color="var(--chart-1)"
                />
                <TrendPanel
                    title={t("admin.trends.logins")}
                    unit={t("admin.trends.logins")}
                    range={range}
                    query={statsQueries.adminLogins(range, unique, newLogins)}
                    color="var(--chart-5)"
                    actions={
                        <>
                            <Toggle
                                size="sm"
                                variant="outline"
                                pressed={newLogins}
                                onPressedChange={setNewLogins}
                                className="text-xs"
                            >
                                {t("admin.trends.firstTime")}
                            </Toggle>
                            <Toggle
                                size="sm"
                                variant="outline"
                                pressed={unique}
                                onPressedChange={setUnique}
                                className="text-xs"
                            >
                                {t("admin.trends.unique")}
                            </Toggle>
                        </>
                    }
                />
            </div>
        </section>
    );
};

/**
 * The health board. It answers an operator's three questions in order: is the machine all
 * right, is anything live that I could break, and is the site being used the way it usually is.
 */
export const AdminOverviewPage = () => (
    <div className="animate-rise flex w-full flex-col gap-7">
        <SystemBoard />
        <LiveNow />
        <Trends />
    </div>
);
