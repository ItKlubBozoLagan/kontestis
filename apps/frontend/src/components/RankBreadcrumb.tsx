import { capitalize, darkenHex } from "@kontestis/utils";
import React, { FC } from "react";

import { useElo } from "../hooks/organisation/useElo";
import { useTranslation } from "../hooks/useTranslation";
import { colorFromRank, rankFromElo } from "../util/rank";
import { Breadcrumb } from "./Breadcrumb";

type Properties = {
    specificElo?: number;
    showExact?: boolean;
    alternateText?: string;
};

export const RankBreadcrumb: FC<Properties> = ({ specificElo, showExact, alternateText }) => {
    const orgElo = useElo();
    const { t } = useTranslation();

    const elo = specificElo ?? orgElo;

    if (elo === undefined) return <></>;

    if (elo === null)
        return <Breadcrumb color={"#adb7c0"}>{t("account.breadcrumbs.unrated")}</Breadcrumb>;

    return (
        <Breadcrumb
            color={colorFromRank(rankFromElo(elo))}
            borderColor={darkenHex(colorFromRank(rankFromElo(elo)), 40)}
        >
            {alternateText ?? capitalize(rankFromElo(elo))} {showExact ? `(${elo.toString()})` : ""}
        </Breadcrumb>
    );
};
