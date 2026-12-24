import type { Translation } from "../../types";
import type { shell as en } from "../en/shell";

export const shell: Translation<typeof en> = {
    skip: "Preskoči na sadržaj",
    live: {
        running: "{{name}} je u tijeku. Natrag na natjecanje",
        starting: "{{name}} uskoro počinje",
    },
    offline: {
        title: "Nema veze s internetom.",
        hint: "Skice su spremljene u ovom pregledniku. Možeš nastaviti kad se veza vrati.",
    },
    palette: {
        title: "Naredbena paleta",
        trigger: "Traži ili skoči na…",
        placeholder: "Traži natjecanja, zadatke i radnje…",
        empty: "Nema rezultata.",
        thisContest: "Ovo natjecanje",
        goTo: "Idi na",
        actions: "Radnje",
        lightTheme: "Prebaci na svijetlu temu",
        darkTheme: "Prebaci na tamnu temu",
        switchLanguage: "Switch to English",
    },
    shortcuts: {
        always: "Uvijek uključeno",
        save: "Spremi (studio zadataka)",
        organiser: "Vođenje natjecanja",
        section: "Skoči na odjeljak",
        nextSection: "Sljedeći odjeljak",
        previousSection: "Prethodni odjeljak",
        participantView: "Otvori prikaz za natjecatelje",
        answer: "Odgovori na najstarije pitanje",
        announce: "Nova obavijest",
        questionMove: "Sljedeće / prethodno pitanje",
        toggle: "Prečaci jednom tipkom",
        toggleHint:
            "Isključi ako diktiraš ili se tipke aktiviraju slučajno. Prečaci s {{mod}} i dalje rade.",
        title: "Tipkovnički prečaci",
        general: "Općenito",
        arena: "Tijekom natjecanja",
        palette: "Naredbena paleta",
        search: "Pretraga",
        help: "Ovaj popis prečaca",
        paste: "Zalijepi rješenje (bilo gdje)",
        submit: "Predaj",
        nextProblem: "Sljedeći zadatak",
        previousProblem: "Prethodni zadatak",
        overview: "Pregled natjecanja",
        standings: "Poredak",
        inbox: "Sandučić",
    },
};
