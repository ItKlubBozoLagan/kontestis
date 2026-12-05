import type { Translation } from "../../types";
import type { problems as en } from "../en/problems";

export const problems: Translation<typeof en> = {
    page: {
        title: "Zadaci",
        description: "Svi zadaci s natjecanja koja vidiš u ovoj organizaciji.",
    },
    exam: {
        finalLabel: "Konačno rješenje",
        noFinalTitle: "Ovaj zadatak nema konačno rješenje",
        noFinalHint:
            "Ocjenjuje se samo tvoje konačno rješenje. Odaberi ga ispod nakon što se evaluira.",
        noFinalOver: "Za ovaj zadatak nije odabrano konačno rješenje.",
        thisIsFinal: "Ovo je tvoje konačno rješenje ovog zadatka.",
        finishedHint:
            "Ispit je završio. Nove predaje se i dalje evaluiraju, ali konačna rješenja više nije moguće mijenjati.",
        otherIsFinal: "Za ovaj zadatak kao konačno je odabrano drugo rješenje.",
    },
    individual: {
        limits: {
            time: "Vremensko",
            memory: "Memorijsko",
            sourceSize: "Veličina programa",
            variant: "Evaluacija",
        },
        bestScore: "Tvoj najbolji",
        submit: {
            title: "Slanje rješenja",
            language: "Jezik",
            output: "Izlaz",
            submit: "Pošalji",
            empty: "Prvo napiši ili učitaj kod.",
            tooLarge: "Tvoj je izvorni kôd veći od ograničenja od {{limit}}.",
            clear: "Očisti",
            upcomingHint: "Natjecanje još nije počelo.",
            loaded: "Učitano: {{name}}",
            detected: "Jezik postavljen na {{language}}",
            dropHere: "Ispusti datoteku za učitavanje",
            jump: "Predaj",
        },
        submissions: {
            all: "Sva rješenja",
        },
    },
};
