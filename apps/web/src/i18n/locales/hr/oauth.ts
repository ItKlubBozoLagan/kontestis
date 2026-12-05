import type { Translation } from "../../types";
import type { oauth as enOauth } from "../en/oauth";

export const oauth: Translation<typeof enOauth> = {
    authorize: {
        title: "Prijava putem Kontestisa",
        heading: "Nastaviti u aplikaciju <b>{{client}}</b>?",
        returnsTo: "Vratit ćemo te na <b>{{host}}</b>",
        switchAccount: "Promijeni račun",
        shares: {
            title: "Što će ova aplikacija vidjeti",
            identity: "Tvoje ime, e-mail adresu i profilnu sliku",
            memberships: "Tvoje organizacije i natjecanja te što u njima smiješ raditi",
            readOnly: "Ne može vidjeti tvoju lozinku, predavati rješenja ni išta ovdje mijenjati",
        },
        continue: "Nastavi kao {{name}}",
        cancel: "Odustani",
        redirecting: "Vraćamo te u aplikaciju {{client}}…",
        failed: "Prijavu nije bilo moguće dovršiti. Pokušaj ponovno.",
        invalidTitle: "Poveznica za prijavu nije ispravna",
        invalidDescription:
            "Kontestis ne prepoznaje aplikaciju koja te je ovamo poslala. Vrati se u nju i kreni ispočetka.",
        unavailableTitle: "Aplikaciju nije moguće provjeriti",
        unavailableDescription: "Kontestis se nije javio. Provjeri vezu i pokušaj ponovno.",
        home: "Otvori Kontestis",
    },
};
