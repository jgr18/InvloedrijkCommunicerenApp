# Invloedrijk Communiceren App, versie 1.4: installatie

Doe dit op je eigen laptop. Reken op ongeveer 30 minuten.

## Wat zit er in deze map

- `app/`: de app zelf. Deze bestanden komen op GitHub.
- `supabase.sql`: het script dat de database klaarzet.
- `INSTALLATIE.md`: deze handleiding.

Zolang `config.js` leeg is, draait de app in demomodus: je voortgang blijft dan alleen in die browser. Je kunt dus ook eerst deel B doen en de app proberen voordat Supabase klaar is. Dubbelklikken op `index.html` werkt niet; de app moet via een webadres geopend worden.

## Deel A. Supabase (de database)

1. **Account maken.** Ga naar supabase.com en kies *Start your project*. Meld je aan met je nieuwe e-mailadres (niet via GitHub, dan blijft het los van je andere account). Bevestig je e-mailadres.
2. **Project maken.** Kies *New project*. Naam: `invloedrijk-communiceren-app`. Heb je het project al onder een andere naam gemaakt, dan is dat geen probleem. Bedenk een databasewachtwoord en bewaar het in je wachtwoordkluis; de app heeft het niet nodig. Regio: een West-Europese, bijvoorbeeld Frankfurt. Plan: Free. Wacht tot het project klaar is (een paar minuten).
3. **Tabellen aanmaken.** Open links *SQL Editor* en kies *New query*. Open `supabase.sql` in Kladblok, kopieer alles, plak het in het venster en klik op *Run*. Je ziet *Success. No rows returned*.
4. **Jezelf als gebruiker toevoegen.** Ga naar *Authentication* → *Users* → *Add user* → *Create new user*. Vul je e-mailadres en een wachtwoord in en zet *Auto Confirm User* aan. Met deze gegevens log je straks in.
5. **Aanmelden door anderen uitzetten.** Ga naar *Authentication* → *Sign In / Providers* (soms onder *Settings*) en zet *Allow new users to sign up* uit. Dan kan niemand anders een account maken. Vrienden voeg je later op dezelfde manier toe als jezelf.
6. **Sleutels opzoeken.** Ga naar *Project Settings* → *API* (of *Data API* en *API Keys*). Je hebt twee dingen nodig:
   - de **Project URL**, zoiets als `https://abcdefgh.supabase.co`
   - de **anon public key** of **publishable key** (een lange tekst). Gebruik nooit de *service_role* of *secret* key.
7. **config.js invullen.** Open `app/config.js` in Kladblok en zet de twee waarden tussen de aanhalingstekens:

   ```js
   window.APP_CONFIG = {
     SUPABASE_URL: "https://abcdefgh.supabase.co",
     SUPABASE_ANON_KEY: "jouw-lange-sleutel"
   };
   ```

   Sla op. Deze sleutel mag openbaar op GitHub staan: de database laat iedere gebruiker alleen zijn eigen gegevens zien.

## Deel B. GitHub Pages (de website)

8. **Repository maken.** Ga naar github.com → *New repository*. Naam: `invloedrijk-communiceren-app`. Kies *Public* (nodig voor gratis GitHub Pages). Klik op *Create repository*.
9. **Bestanden uploaden.** Klik op *uploading an existing file*. Open de map `app` in Verkenner, selecteer alles wat erin staat (ook de map `content`) en sleep het naar het uploadvenster. Klik op *Commit changes*.
   Controleer daarna dat `index.html` direct in de repository staat en niet in een map `app`.
10. **Pages aanzetten.** Ga naar *Settings* → *Pages*. Kies bij *Source* voor *Deploy from a branch*, kies `main` en `/ (root)` en klik op *Save*. Na een à twee minuten staat bovenaan de link, zoiets als `https://jouwnaam.github.io/invloedrijk-communiceren-app/`.

## Deel C. Gebruiken

11. Open de link op je Android-telefoon in **Chrome** en log in met de gegevens uit stap 4.
12. **Installeren als app.** Chrome biedt de app vanzelf aan: onderaan verschijnt *App installeren*, of op het startscherm van de app staat een knop *Installeren*. Zie je die niet, open dan het menu van Chrome (⋮) en kies *App installeren* (op sommige telefoons *Toevoegen aan startscherm* → *Installeren*). De app krijgt een eigen icoon, staat in je app-overzicht en opent zonder adresbalk.
    Op een iPhone gaat het via Safari: *Deel* → *Zet op beginscherm*.

## Later bijwerken

Een nieuwe versie zet je op GitHub door de bestanden opnieuw te uploaden (zelfde naam, dan worden ze vervangen). **Upload `config.js` dan niet mee**, anders overschrijf je je ingevulde sleutels met een leeg bestand. Nieuwe opgaven komen in `content/`. Je voortgang staat in Supabase en blijft bewaard.

De geïnstalleerde app haalt nieuwe versies zelf op: sluit hem helemaal af en open hem opnieuw (soms twee keer).

## Bijwerken naar 1.4

Upload op GitHub (*Add file → Upload files*) en kies *Commit changes*:

- `app.js`, `style.css`, `sw.js`
- de map `content/les1/` (alle 17 bestanden; die hebben nu de woorden voor *Markeer het signaal*)

**Niet** `config.js`. In Supabase verandert niets.

## Als het niet werkt

- *Inloggen lukte niet*: controleer e-mailadres en wachtwoord, en of *Auto Confirm User* aan stond.
- *Gegevens laden lukte niet*: het SQL-script is niet (helemaal) uitgevoerd, of `config.js` bevat een typfout.
- *Je ziet de demobalk*: `config.js` is leeg of niet opgeslagen voor het uploaden.
- *404 op de link*: wacht nog een minuut, en controleer of `index.html` in de hoofdmap staat.
