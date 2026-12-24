import type { Translation } from "../../types";
import type { auth as enAuth } from "../en/auth";

export const auth: Translation<typeof enAuth> = {
    brand: {
        headline: "Natjecanja i ispiti iz programiranja",
        lead: "Predaješ svoj kod, a Kontestis ga provjerava na test primjerima i boduje. Škole i klubovi ovdje mogu organizirati vlastita natjecanja i ispite.",
        facts: {
            practice: "Zadaci s prošlih natjecanja dostupni su za vježbu.",
            languages: "Podržani jezici: C, C++, Python, Java i drugi.",
        },
        demo: {
            contest: "Kolo 3",
            left: "preostalo",
            submission: "Tvoja predaja",
            standings: "Poredak",
            you: "Ti",
        },
    },
    login: {
        title: "Prijava",
        withEmail: "ili e-mailom",
        submit: "Prijavi se",
        noAccount: "Prvi put na Kontestisu?",
        register: "Otvori račun",
        registered:
            "Račun je otvoren. Potvrdi e-mail poveznicom koju smo ti poslali pa se prijavi.",
        confirmed: "E-mail je potvrđen. Sada se možeš prijaviti.",
        verificationResent:
            "E-mail još nije potvrđen. Upravo smo ti poslali novu poveznicu za potvrdu.",
        errors: {
            invalid: "Pogrešan e-mail ili lozinka.",
            captcha: "Captcha provjera nije prošla. Pokušaj ponovno.",
            unverified: "E-mail još nije potvrđen. Provjeri pretinac.",
            generic: "Nešto je pošlo po krivu. Pokušaj ponovno.",
            captchaUnavailable: "Captcha se nije učitala. Provjeri vezu i pokušaj ponovno.",
            google: "Prijava Googleom nije uspjela. Pokušaj ponovno.",
        },
    },
    sso: {
        aai: "Nastavi s AAI@EduHr",
        hint: "Lozinka ti ne treba: račun se otvara sam pri prvoj prijavi.",
    },
    contestDay: {
        title: "Račun za natjecanje",
        description: "Prijavi se korisničkim imenom koje ti je dao organizator",
    },
    register: {
        title: "Otvori račun",
        fullName: "Ime i prezime",
        fullNamePlaceholder: "Ana Anić",
        passwordHint: "Najmanje {{count}} znaka.",
        submit: "Otvori račun",
        confirmHint: "Poslat ćemo ti e-mail s poveznicom za potvrdu adrese.",
        withSso: "ili se prijavi putem",
        haveAccount: "Već imaš račun?",
        login: "Prijavi se",
        errors: {
            conflict: "Za ovaj e-mail već postoji račun. Prijavi se.",
        },
    },
    temporary: {
        title: "Prijava na natjecanje",
        subtitle: "Upiši korisničko ime i lozinku koje ti je dao organizator.",
        username: "Korisničko ime",
        submit: "Uđi u natjecanje",
        back: "Imam običan račun",
        invalid: "Korisničko ime i lozinka se ne podudaraju.",
        invalidHint:
            "Provjeri velika slova i slične znakove (0 i O, 1 i l). Ako i dalje ne radi, javi se organizatoru.",
    },
    validation: {
        email: "Upiši ispravnu e-mail adresu.",
        password: "Upiši lozinku.",
        passwordShort: "Upiši najmanje {{count}} znaka.",
        fullName: "Upiši ime i prezime (najmanje {{count}} znaka).",
        username: "Upiši korisničko ime.",
    },
    password: {
        show: "Prikaži lozinku",
        hide: "Sakrij lozinku",
    },
    aai: {
        linking: "Povezivanje AAI@EduHr računa…",
        loggingIn: "Prijava putem AAI@EduHr…",
        wait: "Ovo traje samo trenutak. Ne zatvaraj karticu.",
        failed: "AAI@EduHr autentikacija nije uspjela.",
        link: "Poveži",
    },
    fields: {
        email: "E-mail",
        password: "Lozinka",
    },
};
