import type { Translation } from "../../types";
import type { managementProblems as en } from "../en/managementProblems";

const statementTemplate = `## Opis

Ispričaj priču i precizno reci što treba izračunati.

## Ulaz

U prvom retku nalazi se cijeli broj $n$ ($1 \\leq n \\leq 10^5$).

## Izlaz

Ispiši jedan redak s rješenjem.

## Test primjeri

#### Ulaz

\`\`\`
3
\`\`\`

#### Izlaz

\`\`\`
6
\`\`\`
`;

export const managementProblems: Translation<typeof en> = {
    studio: {
        nav: "Sadržaj zadatka",
        switch: "Promijeni zadatak",
        allProblems: "Svi zadaci",
        points_one: "{{count}} bod",
        points_few: "{{count}} boda",
        points_other: "{{count}} bodova",
        pts: "bod.",
        tests: "Testovi",
        allClusters: "Svi klasteri",
        allGenerators: "Svi generatori",
        noClusters: "Još nema klastera",
        expand: "Prikaži test podatke za {{name}}",
        collapse: "Sakrij test podatke za {{name}}",
        hideTree: "Sakrij stablo zadatka",
        showTree: "Prikaži stablo zadatka",
    },
    views: {
        statement: "Tekst zadatka",
        setup: "Postavke",
        solution: "Rješenje",
        tests: "Testovi",
        submissions: "Predaje",
    },
    draft: {
        unsaved: "Nespremljene promjene",
        discard: "Odbaci",
        saved: "Zadatak spremljen",
        invalid: "Neka polja treba ispraviti prije spremanja.",
    },
    guard: {
        title: "Izaći bez spremanja?",
        problem: "Zadatak „{{title}}“ ima nespremljene promjene.",
        page: "Na ovoj stranici ima nespremljenih promjena.",
        stay: "Nastavi uređivati",
        discard: "Odbaci promjene",
        save: "Spremi i nastavi",
    },
    validation: {
        required: "Obavezno",
        integer: "Mora biti cijeli broj",
        range: "Mora biti između {{min}} i {{max}}",
        min: "Mora biti najmanje {{min}}",
        maxLength: "Najviše {{max}} znakova",
    },
    code: {
        openFile: "Otvori datoteku",
    },
    readiness: {
        checking: "Provjera…",
        status: {
            ready: "Spreman za evaluaciju",
            generating: "Testovi se generiraju…",
            loading: "Provjera…",
        },
        statement: {
            label: "Tekst zadatka",
            ok_one: "{{count}} riječ",
            ok_few: "{{count}} riječi",
            ok_other: "{{count}} riječi",
            missing: "Još nema teksta zadatka",
        },
        tests: {
            label: "Testovi",
            noClusters: "Još nema klastera",
            emptyCluster: "Klaster #{{index}} nema test podataka",
            noPoints: "Nijedan klaster ne donosi bodove",
        },
        generation: {
            label: "Generiranje",
            failed_one: "Generiranje nije uspjelo u {{count}} klasteru",
            failed_few: "Generiranje nije uspjelo u {{count}} klastera",
            failed_other: "Generiranje nije uspjelo u {{count}} klastera",
            pending: "Testovi se generiraju…",
            stale_one: "{{count}} klaster još nije generiran",
            stale_few: "{{count}} klastera još nisu generirana",
            stale_other: "{{count}} klastera još nije generirano",
            ok: "Svi su klasteri generirani",
        },
        solution: {
            label: "Referentno rješenje",
            ok: "Jezik: {{language}}",
            needed_one: "{{count}} test podatak treba referentno rješenje",
            needed_few: "{{count}} test podatka trebaju referentno rješenje",
            needed_other: "{{count}} test podataka treba referentno rješenje",
            missing: "Nema referentnog rješenja",
        },
        checker: {
            label: "Skripta za evaluaciju",
            missing: "Skripta za evaluaciju je prazna",
        },
    },
    list: {
        title: "Zadaci",
        description:
            "Koliko koji zadatak nosi, kako ide natjecateljima i je li spreman za evaluaciju.",
        create: "Novi zadatak",
        empty: "Ovo natjecanje još nema zadataka",
        ready: "spremno za evaluaciju",
        count_one: "{{count}} zadatak",
        count_few: "{{count}} zadatka",
        count_other: "{{count}} zadataka",
        points_one: "ukupno {{count}} bod",
        points_few: "ukupno {{count}} boda",
        points_other: "ukupno {{count}} bodova",
        contestants_one: "{{count}} natjecatelj",
        contestants_few: "{{count}} natjecatelja",
        contestants_other: "{{count}} natjecatelja",
        noSubmissions: "Nema predaja",
        orderHint:
            "Slova prate redoslijed u natjecanju: prvo zadaci s manje bodova, zatim po nazivu.",
        columns: {
            name: "Zadatak",
            readiness: "Spremnost",
            solves: "Prihvaćeno / predano",
            score: "Bodovi",
        },
        sort: {
            label: "Poredaj zadatke",
            order: "Redoslijed natjecanja",
            attention: "Prvo nedovršeni",
            name: "Po nazivu",
            activity: "Najviše predaja",
        },
        deleted: "Zadatak obrisan",
        deleteDescription:
            "„{{title}}“ bit će obrisan zajedno sa svim klasterima, test podacima i predajama.",
    },
    statement: {
        name: "Naziv",
        untitled: "Zadatak bez naziva",
        layout: "Raspored uređivača",
        modes: {
            write: "Pisanje",
            split: "Usporedno",
            preview: "Pregled",
        },
        placeholder: "Napiši tekst zadatka u Markdownu…",
        syntax: "Markdown · LaTeX unutar $…$ i $$…$$ · blokovi koda",
        template: statementTemplate,
        useTemplate: "Kreni od predloška",
        words_one: "{{count}} riječ",
        words_few: "{{count}} riječi",
        words_other: "{{count}} riječi",
        contestantView: "Kako ga vide natjecatelji",
        emptyPreview: "Tekst zadatka pojavit će se ovdje dok ga pišeš.",
        formatting: "Oblikovanje",
        tools: {
            heading: "Naslov",
            bold: "Podebljano",
            italic: "Kurziv",
            code: "Kôd u retku",
            math: "Formula",
            bullets: "Popis s oznakama",
            numbers: "Numerirani popis",
            link: "Poveznica",
            fence: "Blok koda",
        },
        samples: {
            bold: "važno",
            italic: "istaknuto",
            code: "kod",
            link: "tekst poveznice",
        },
        insert: "Umetni",
        snippets: {
            example: "Primjer ulaza i izlaza",
            scoringTable: "Tablica bodovanja prema klasterima",
            table: "Tablica",
            input: "Ulaz",
            output: "Izlaz",
            scoring: "Bodovanje",
            subtask: "Podzadatak",
            points: "Bodovi",
            constraints: "Ograničenja",
        },
    },
    form: {
        createTitle: "Novi zadatak",
        createDescription: "U natjecanju {{contest}}",
        createHint:
            "Kreće s ograničenjima od 1000 ms i 256 MiB i odmah se otvara u studiju, gdje pišeš tekst, dodaješ testove i podešavaš evaluaciju.",
        create: "Stvori i otvori",
        created: "Zadatak stvoren",
        limits: "Ograničenja",
        limitsHint: "Vrijede za svaki test podatak: 50–10000 ms i 32–10240 MiB.",
        timeLimit: "Vremensko ograničenje",
        memoryLimit: "Memorijsko ograničenje",
        tags: "Oznake",
        tagsPlaceholder: "Upiši oznaku i pritisni Enter",
        tagsHint:
            "Teme pomažu natjecateljima pronaći zadatak; oznaka oblika *1400 određuje težinu.",
        removeTag: "Ukloni oznaku {{tag}}",
        evaluation: "Evaluacija",
        evaluationVariant: "Način evaluacije",
        variantHints: {
            plain: "Izlaz se uspoređuje s očekivanim izlazom.",
            checker: "Skripta za provjeru odlučuje je li izlaz točan.",
            interactive: "Rješenje komunicira s interaktorom.",
            "output-only": "Sudionici predaju izlazne datoteke umjesto koda.",
        },
        evaluationLanguage: "Jezik skripte",
        evaluationScript: "Skripta za evaluaciju",
        useCheckerTemplate: "Umetni primjer skripte za provjeru",
        solutionLanguage: "Jezik",
        solutionCode: "Referentno rješenje",
        solutionPlaceholder: "Zalijepi referentno rješenje ili ga otvori iz datoteke…",
        solutionHint:
            "Stvara očekivani izlaz svakog test podatka postavljenog na „Referentno rješenje“. Nakon izmjene ponovno generiraj klastere.",
    },
    problem: {
        score: "Ukupno bodova",
        viewPublic: "Otvori kao natjecatelj",
        generators: "Generatori",
        delete: "Obriši zadatak",
        deleteHint: "Briše zadatak zajedno s klasterima, test podacima i svim predajama.",
    },
    clusters: {
        create: "Novi klaster",
        empty: "Klasteri grupiraju test podatke u podzadatke: predaja osvaja bodove klastera kad prođe sve njegove test podatke.",
        hint: "Klasteri se evaluiraju ovim redom, a bodovi klastera dodjeljuju se tek kad prođu svi njegovi test podaci.",
        name: "Klaster #{{index}}",
        sample: "Primjer",
        count_one: "{{count}} klaster",
        count_few: "{{count}} klastera",
        count_other: "{{count}} klastera",
        testcases_one: "{{count}} test podatak",
        testcases_few: "{{count}} test podatka",
        testcases_other: "{{count}} test podataka",
        moveUp: "Pomakni gore",
        moveDown: "Pomakni dolje",
        pointsOf: "Bodovi: {{name}}",
        pointsHint: "Bodove klastera mijenjaš klikom na broj.",
        deleted: "Klaster obrisan",
        deleteDescription:
            "Klaster, njegovi test podaci i njihovi rezultati bit će obrisani, a svi bodovi ponovno izračunati.",
        dialog: {
            title: "Novi klaster",
            description: "U zadatku {{problem}}",
            score: "Bodovi",
            sample: "Klaster s primjerima",
            sampleHint: "Vidljiv je natjecateljima i ne donosi bodove.",
            useGenerator: "Popuni ga generatorom",
            useGeneratorHint: "Test podaci nastaju u istom koraku.",
            generator: "Generator",
            selectGenerator: "Odaberi generator",
            noGenerators: "Ovaj zadatak još nema generatora. Najprije dodaj jedan.",
            testCount: "Broj test podataka",
            preview_one: "Stvara {{count}} test podatak s ulazom generatora 1.",
            preview_few: "Stvara {{count}} test podatka s ulazima generatora 1, 2, …, {{count}}.",
            preview_other:
                "Stvara {{count}} test podataka s ulazima generatora 1, 2, …, {{count}}.",
            create: "Stvori klaster",
            created: "Klaster stvoren",
            open: "Otvori",
        },
    },
    cluster: {
        scoring: "Bodovanje",
        score: "Bodovi",
        order: "Redoslijed",
        orderHint:
            "Klasteri se redaju po rednom broju, od najmanjeg. Strelice u pregledu testova same ih prenumeriraju.",
        sample: "Klaster s primjerima",
        saved: "Klaster spremljen",
        generation: "Generiranje",
        generationHint:
            "Generirani ulazi i očekivani izlazi spremaju se u predmemoriju. Generiraj ponovno nakon izmjene generatora, referentnog rješenja ili test podatka.",
        stateHints: {
            ready: "Ulazi i očekivani izlazi su spremni.",
            pending: "Pokreću se generatori i referentno rješenje…",
            "not-ready":
                "Još nije generirano. Generiraj da provjeriš može li se svaki test podatak proizvesti.",
            error: "Generiranje nije uspjelo. Ispravi uzrok i generiraj ponovno.",
        },
        dropCache: "Isprazni predmemoriju",
        regenerate: "Generiraj",
        generateAll: "Generiraj sve",
        generateOutdated: "Generiraj zastarjele",
        generationStarted_one: "Generiranje pokrenuto za {{count}} klaster",
        generationStarted_few: "Generiranje pokrenuto za {{count}} klastera",
        generationStarted_other: "Generiranje pokrenuto za {{count}} klastera",
        saveFirst: "Najprije spremi promjene: pokreće se spremljena verzija.",
        dropped: "Predmemorija ispražnjena",
        regenerating: "Generiranje pokrenuto",
        delete: "Obriši klaster",
    },
    status: {
        ready: "Spremno",
        pending: "Generira se…",
        "not-ready": "Nije spremno",
        "generator-error": "Greška generatora",
        "validation-error": "Greška validacije",
        "solution-error": "Greška rješenja",
        errorDetails: "Detalji greške",
        showDetails: "Prikaži detalje",
        hideDetails: "Sakrij detalje",
    },
    testcases: {
        title: "Test podaci",
        create: "Novi test podatak",
        empty: "Još nema test podataka",
        emptyHint:
            "Dodaj ih jedan po jedan, prenesene ili generirane. Klaster bez test podataka ne može dodijeliti bodove.",
        name: "Test podatak #{{index}}",
        deleted: "Test podatak obrisan",
        deleteDescription:
            "Postojeće predaje zadržavaju svoje bodove dok se ponovno ne evaluiraju. Ova radnja se ne može poništiti.",
        uploadedInput: "Preneseni ulaz",
        missingInput: "Nema ulazne datoteke",
        solutionOutput: "Izlaz rješenja",
        uploadedOutput: "Preneseni izlaz",
        missingOutput: "Nema izlazne datoteke",
        dialog: {
            title: "Novi test podatak",
            generatorInputHint:
                "Prosljeđuje se generatoru na standardni ulaz, npr. redni broj ili sjeme.",
            manualHint: "Otvorit će se čim nastane pa možeš odmah dodati datoteke.",
            generatorHint: "Ulaz nastaje pri generiranju klastera.",
            create: "Stvori test podatak",
            created: "Test podatak stvoren",
        },
    },
    types: {
        manual: "Prenesena datoteka",
        generator: "Generator",
        auto: "Referentno rješenje",
    },
    testcase: {
        settings: "Izvor",
        inputType: "Ulaz",
        outputType: "Očekivani izlaz",
        hints: {
            manualInput: "Ulaznu datoteku daješ ti.",
            generatorInput: "Generator stvara ulaz iz vrijednosti koju mu zadaš.",
            autoOutput: "Nastaje pokretanjem referentnog rješenja nad ulazom.",
            manualOutput: "Datoteku s očekivanim izlazom daješ ti.",
        },
        generator: "Generator",
        generatorInput: "Ulaz generatora",
        unknownGenerator: "Obrisani generator",
        unsavedSource: "Spremi da se primijeni. Datoteke ispod još prikazuju spremljene postavke.",
        saved: "Test podatak spremljen",
        previous: "Prethodni test podatak",
        next: "Sljedeći test podatak",
        input: "Ulaz",
        output: "Očekivani izlaz",
        noFile: "Još nema datoteke",
        unreadable:
            "Datoteku nije moguće učitati iz pohrane. Dodaj je ponovno ili generiraj klaster.",
        size: "Redaka: {{lines}} · znakova: {{characters}}",
        drop: "Ispusti datoteku ovdje ili",
        browse: "odaberi",
        enterText: "Uredi kao tekst",
        submitText: "Spremi tekst",
        uploaded: "Datoteka prenesena",
        uploading: "Prijenos…",
        previewTruncated: "prikazano prvih {{limit}}",
        notAvailable: "Još nije generirano. Pojavit će se kad se klaster generira.",
        delete: "Obriši test podatak",
        uploadDisabledInput:
            "Stvara ga generator. Prebaci ulaz na „Prenesena datoteka“ ako želiš dati vlastiti.",
        uploadDisabledOutput:
            "Stvara ga referentno rješenje. Prebaci očekivani izlaz na „Prenesena datoteka“ ako želiš dati vlastiti.",
    },
    generators: {
        title: "Generatori",
        description:
            "Generator je program koji ispisuje ulaz test podatka. Ulaz generatora (broj, sjeme, parametre) čita sa standardnog ulaza.",
        create: "Novi generator",
        empty: "Još nema generatora",
        unused: "još se ne koristi",
        usedBy: "Koriste ga",
        unusedHint:
            "Nijedan test podatak još ne koristi ovaj generator. Odaberi ga pri stvaranju klastera ili test podatka.",
        regenerateHint: "Nakon izmjene generatora ponovno generiraj ove klastere.",
        delete: "Obriši generator",
        deleted: "Generator obrisan",
        deleteDescription:
            "Test podaci koji koriste ovaj generator bit će označeni kao neispravni.",
        dialog: {
            title: "Novi generator",
            create: "Stvori generator",
            created: "Generator stvoren",
        },
        name: "Naziv",
        namePlaceholder: "npr. random-mali",
        language: "Jezik",
        code: "Kod",
        saved: "Generator spremljen",
    },
    submissions: {
        empty: "Još nema predaja.",
        rejudge: "Ponovno evaluiraj",
        rejudgeStarted: "Ponovna evaluacija pokrenuta",
        samplesPassed: "Primjeri prolaze",
        samplesFailed: "Primjeri ne prolaze",
        stats: {
            people: "Natjecatelji",
            total: "Predaje",
            accepted: "Prihvaćeno",
        },
        columns: {
            user: "Korisnik",
            verdict: "Rezultat",
            time: "Vrijeme",
            memory: "Memorija",
            language: "Jezik",
            points: "Bodovi",
            samples: "Primjeri",
            submitted: "Predano",
        },
    },
};
