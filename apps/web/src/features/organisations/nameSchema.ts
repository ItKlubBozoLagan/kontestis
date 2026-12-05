import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";

const NAME_MAX = 128;

/**
 * What an organisation's name has to be, for creating and for renaming one. A hook because the
 * messages are the viewer's language, not zod's English defaults.
 */
export const useOrganisationNameSchema = () => {
    const { t } = useTranslation();

    return useMemo(
        () =>
            z.object({
                name: z
                    .string()
                    .trim()
                    .min(1, t("organisations.validation.name"))
                    .max(NAME_MAX, t("organisations.validation.nameLength", { max: NAME_MAX })),
            }),
        [t]
    );
};
