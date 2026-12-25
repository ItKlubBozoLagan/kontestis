import type { Translation } from "../../types";
import type { archive as enArchive, home as enHome, season as enSeason } from "../en/home";

export const home: Translation<typeof enHome> = {
    greeting: {
        morning: "Dobro jutro, {{name}}",
        afternoon: "Dobar dan, {{name}}",
        evening: "Dobra večer, {{name}}",
    },
    focus: {
        live: "Upravo traje",
        next: "Sljedeće na redu",
        enter: "Uđi u natjecanje",
        workspace: "Upravljaj natjecanjem",
        score: "tvoji bodovi: {{points}}",
        briefing: "Otvori natjecanje",
        quietTitle: "Nema zakazanih natjecanja",
        quietHint:
            "Možeš rješavati zadatke s prošlih natjecanja ili se kodom pridružiti natjecanju.",
        resume: "Riješi {{title}}",
        archive: "Arhiva zadataka",
    },
    also: "Ostala natjecanja",
    recent: "Nedavna natjecanja",
    stats: {
        rating: "Rejting",
        toNext: "{{points}} do ranga {{rank}}",
        topRank: "Dosegnut najviši rang",
        unrated: "Rejting dobivaš nakon prvog službenog natjecanja.",
        solved: "Riješeno",
        problems: "zadataka u ovoj organizaciji",
        accuracy: "Prihvaćeno",
        submissions_one: "od {{count}} predaje",
        submissions_few: "od {{count}} predaje",
        submissions_other: "od {{count}} predaja",
    },
    practice: {
        title: "Neriješeni zadaci",
    },
};

export const season: Translation<typeof enSeason> = {
    summary_one: "{{count}} natjecanje u ovoj organizaciji",
    summary_few: "{{count}} natjecanja u ovoj organizaciji",
    summary_other: "{{count}} natjecanja u ovoj organizaciji",
    points: "bod.",
    organiser: "Organizator",
    live: "Upravo traje",
    upcoming: "Nadolazeća",
    empty: "Nema natjecanja koja odgovaraju.",
    filters: {
        all: "Sva",
        mine: "Prijavljena",
        official: "Službena",
        exams: "Ispiti",
    },
};

export const archive: Translation<typeof enArchive> = {
    search: "Traži zadatke ili natjecanja…",
    progress_one: "riješeno · {{count}} u tijeku",
    progress_few: "riješeno · {{count}} u tijeku",
    progress_other: "riješeno · {{count}} u tijeku",
    count_one: "{{count}} zadatak",
    count_few: "{{count}} zadatka",
    count_other: "{{count}} zadataka",
    reset: "Poništi",
    empty: "Nijedan zadatak ne odgovara ovim filtrima.",
    status: {
        all: "Svi",
        todo: "Za riješiti",
        started: "U tijeku",
        solved: "Riješeni",
    },
    difficulty: {
        label: "Težina",
        any: "Bilo koja težina",
        easy: "Lagani (ispod 1300)",
        medium: "Srednji (1300–1700)",
        hard: "Teški (1800+)",
    },
    topics: {
        label: "Teme",
        search: "Traži teme…",
        empty: "Nema takvih tema.",
        picked: "Teme, odabrano: {{count}}",
        remove: "Ukloni temu {{topic}}",
    },
};
