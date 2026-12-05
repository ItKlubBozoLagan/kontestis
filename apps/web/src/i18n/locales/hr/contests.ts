import type { Translation } from "../../types";
import type { contests as en } from "../en/contests";

export const contests: Translation<typeof en> = {
    page: {
        title: "Natjecanja",
        search: "Pretraži natjecanja…",
    },
    table: {
        register: "Registriraj se",
        registered: "Registriran",
        official: "Službeno",
        exam: "Ispit",
        private: "Privatno",
    },
    register: {
        success: "Registriran si za {{name}}",
        consentTitle: "Suglasnost za obradu podataka",
        minor: "Maloljetnim natjecateljima je potrebna <consent>suglasnost</consent> odgovorne osobe, molimo da suglasnost pošaljete <form>ovdje</form>. U slučaju da ne priložite suglasnost na vrijeme (najkasnije do završnog online kola) vaši rezultati neće biti na službenim rang listama, te nećete imati pravo sudjelovanja u finalu natjecanja.",
        adult: "Sudjelovanjem u Natjecanju pristajem na obradu i objavu svojih podataka za provođenje Natjecanja. To uključuje javno proglašenje pobjednika, dodjelu nagrada te objavu materijala vezanih uz promociju Natjecanja.",
        website: "Stranica natjecanja",
        rules: "Pravilnik natjecanja",
        ok: "U redu",
    },
    view: {
        manage: "Upravljaj",
        exam: "Ispit",
        official: "Službeno",
        problems: "Zadaci",
        examProblems: "Zadaci ispita",
        totalScore: "Tvoji bodovi",
        notStarted: "Zadaci će biti vidljivi kada natjecanje počne.",
        noProblems: "Ovo natjecanje još nema zadataka.",
        notRegisteredHint: "Registriraj se kako bi predavao rješenja i postavljao pitanja.",
    },
    leaderboard: {
        title: "Poredak",
        running: "Trenutni poredak",
        finished: "Konačni poredak",
        contestant: "Natjecatelj",
        total: "Ukupno bodova",
        disabled: "Trenutno nije moguće vidjeti bodovnu listu.",
        notStarted: "Poredak će se pojaviti kada natjecanje počne.",
        empty: "Iznenađujuće, bodovna lista je prazna.",
        showAll: "Prikaži organizatore",
        rank: "#",
    },
    announcements: {
        title: "Obavijesti",
        empty: "Nema obavijesti za sada.",
    },
    clock: {
        upcoming: "Počinje za",
        running: "Preostalo vrijeme",
        finished: "Natjecanje je završilo",
        startsAt: "Počinje {{time}}",
        endsAt: "Završava {{time}}",
        endedAt: "Završilo {{time}}",
        elapsed: "Proteklo vrijeme natjecanja",
    },
    exam: {
        notStarted: "Zadaci će biti vidljivi kada ispit počne.",
        noFinal: "Nema konačnog rješenja",
        finalPoints: "{{score}} / {{max}} bodova",
    },
    questions: {
        title: "Pitanja",
        ask: "Postavi pitanje…",
        send: "Pošalji",
        waiting: "Čekanje odgovora",
        answered: "Odgovoreno",
        empty: "Još nema pitanja.",
        onlyRunning: "Pitanja se mogu postavljati dok natjecanje traje.",
    },
    thread: {
        notFound: "Ovo pitanje ne postoji ili ga ne možeš vidjeti.",
    },
    temporary: {
        title: "Tvoja natjecanja",
    },
};
