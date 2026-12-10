# Invloedrijk Communiceren App, versie 1.6: broncode

Dit is de broncode van de oefenapp van Jan voor Les 1 (belangmodelvragen). Je kunt deze map gebruiken om de app in een andere chat verder te bouwen. De paden hieronder zijn de paden in de GitHub-repository.

## Hosting
- GitHub Pages: een statische app zonder bouwstap.
- Supabase: inloggen met e-mail en wachtwoord, en drie tabellen met RLS (zie `supabase.sql`).
- `config.js` staat hier niet in. Op GitHub staat een ingevulde versie met de Supabase-URL en de publishable (anon) key. Overschrijf of upload dat bestand nooit en vraag nooit om de service_role-sleutel.
- De iconen (`icons/*.png`) staan alleen op GitHub.

## Bestanden
| Bestand | Rol |
|---|---|
| `index.html` | laadt in deze volgorde: supabase-js@2 (CDN), config.js, store.js, app.js |
| `app.js` | alle logica en schermen (vanilla JS, data-act event delegation) |
| `store.js` | opslag: Supabase, of de demomodus via localStorage als config.js leeg is |
| `style.css` | opmaak (licht en donker) |
| `sw.js` | service worker, network-first; het CACHE-nummer gaat omhoog bij elke versie |
| `manifest.webmanifest`, `icon.svg` | PWA (installeerbaar op Android) |
| `supabase.sql` | de tabellen oefenpogingen, itemstatus en onbruikbaar, met RLS en GRANT-regels |
| `INSTALLATIE.md` | stappenplan voor de gebruiker |
| `content/index.json` | lessen, onderdelen, de volgorde van de sets en de vijf families (codes 1–5) |
| `content/patronen.json` | 17 patronen (inclusief "Geen patroon"), met familie, verbergt, belangmodelvraag (veld `eersteVraag`) en door naar belang |
| `content/les1/<patroon>.json` | 17 sets van 30 opgaven (510 in totaal) |

## Opgaveformaat (content/les1)
Een opgave heeft deze velden: `id` (L1-BP-CODE-NN), `zin`, `patroon`, `signaal`, `stap1.opties[]` en `stap2.opties[]`. Elke optie heeft `type` (juist, bijna1, bijna2 of misgreep), `tekst` en `uitleg`. Verder: `antwoord` (het antwoord van de ander na stap 1), `woorden` (de zin gesplitst op spaties) en `signaalIdx` (de indexen van de signaalwoorden; `[]` bij geen patroon, `null` als er geen signaal is gevonden).

## Oefenvormen (de sleutel staat tussen haakjes)
- **Eerst de familie, dan het patroon** (`familie`): kies een familie (Oplossingen, Afwijzingen, Vergelijkingen, Inkledingen, Oordelen of Geen patroon), daarna het patroon binnen die familie.
- **Markeer het signaal** (`signaal`): tik de signaalwoorden aan, daarna kies je het patroon. Goed = minstens één signaalwoord aangetikt en geen woord dat er niet bij hoort.
- **Herken het patroon** (`herken`): vier patronen om uit te kiezen.
- **Twee stappen** (`tweestappen`): een belangmodelvraag, daarna een vervolgvraag naar het belang.

## Planning
- Herhalen volgt Leitner-bakken met de intervallen 0, 1, 3, 7, 16, 35 en 75 dagen; vanaf bak 3 geldt een opgave als beheerst. Goed: één bak hoger. Fout: de opgave komt na 10 minuten terug. Er wordt niet meer naar zekerheid gevraagd (sinds 1.6).
- Dagmix van ongeveer 10 minuten, berekend met een geschatte tijd per vorm: familie 20 s, signaal 25 s, herken 15 s, twee stappen 75 s.
  - Eerst de herhalingen, tot ongeveer 7 minuten.
  - Elke nieuwe zin doorloopt de treden familie → signaal → twee stappen. Een trede gaat pas open als de vorige minstens één keer goed was (bak ≥ 1).
  - Nieuwe zinnen komen uit twee patronen tegelijk. Er komen geen nieuwe bij als er al 30 zinnen in de leerfase zitten.
  - Volgorde in de dagmix: eerst de herkenvormen, daarna twee stappen.

## Wijzigingen in 1.6 (10-12-2026)
- De vraag ‘Hoe zeker ben je?’ (gok, twijfel, zeker) is weg. Je tikt een antwoord aan en krijgt direct de terugkoppeling. Goed telt zoals ‘zeker goed’ eerder telde, fout zoals voorheen. De tellers ‘Goed maar onzeker’ op het eindscherm en in de analyse zijn vervallen. In Supabase blijft de kolom zekerheid bestaan; nieuwe pogingen krijgen daar leeg.

## Wijzigingen in 1.5 (10-12-2026)
- Families A–E vervangen door vijf benoemde families, gelijk aan het hulpmiddel Belangmodelvragen v1.2: 1 Oplossingen (Verzoek, Middel, Precieze maat, Vage aanduiding), 2 Afwijzingen (Vermijding, Besluit of nee, Uitstel), 3 Vergelijkingen (Voorkeur, Verandering, Herhaling, Lang gekoesterd), 4 Inkledingen (Verkleiner, Collectief, Aankondiger), 5 Oordelen (Oordeel zonder maatstaf, Moeten en niet kunnen). De app toont overal de familienaam in plaats van een letter.
- Versterker of bewijs en Namens anderen zijn samengevoegd tot het patroon Collectief, met twee sets: `versterker.json` (bewijs via de groep) en `namensanderen.json` (namens de groep). De bestandsnamen en opgave-id's zijn gelijk gebleven, zodat de voortgang in Supabase blijft kloppen.
- ‘echt’ telt niet meer als signaalwoord bij Collectief (wel nog binnen ‘nu echt’ bij Lang gekoesterd en ‘kan echt niet’ bij Moeten).
- Oordeel zonder maatstaf: de 32 opgaven zijn herschreven. Stap 1 vraagt nu eerst naar de betekenis (“Wat maakt het [oneerlijk] voor je?”), met een nieuw antwoord van de ander; stap 2 vraagt wat het wél goed zou maken.
- Onderdeel heet Belangmodelvragen; label ‘Eerste vraag (tabel)’ heet ‘Belangmodelvraag (tabel)’.
- Oude pogingen in Supabase bevatten nog familieletters en de oude patroonnamen; die verschijnen alleen in de statistieken van fouten en verwarring.

## Nog open
- Op de laptop staat een installeerknop op de startpagina. Jan wil die nog niet aanpassen.
