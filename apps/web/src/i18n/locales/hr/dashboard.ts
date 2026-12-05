import type { Translation } from "../../types";
import type { dashboard as en } from "../en/dashboard";

export const dashboard: Translation<typeof en> = {
    next: {
        all: "Sva natjecanja",
    },
    alerts: {
        title: "Obavijesti",
        older: "Prikaži starije",
        collapse: "Sažmi",
    },
    practice: {
        all: "Svi zadaci",
        fallback: "Pregledaj zadatke iz prošlih natjecanja i nastavi vježbati.",
    },
};
