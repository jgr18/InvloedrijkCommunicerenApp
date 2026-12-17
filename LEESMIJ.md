# Invloedrijk Communiceren App, versie 1.9.7: broncode

Dit is de broncode van de oefenapp van Jan voor Les 1 (belangmodelvragen) en Les 2 (structuren van Abrahams: VVV, VER, Wat – En dus – En nu, BLUF). Je kunt deze map gebruiken om de app in een andere chat verder te bouwen. De paden hieronder zijn de paden in de GitHub-repository.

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
| `content/index.json` | lessen, onderdelen, de volgorde van de sets en de vijf families (codes 1–5, met `kern` en `richting`) |
| `content/patronen.json` | 17 patronen (inclusief "Geen patroon"), met familie, verbergt, belangmodelvraag (veld `eersteVraag`) en door naar belang |
| `content/les1/<patroon>.json` | 17 sets van 30 opgaven (510 in totaal) |
| `content/naslag.json` | spiekbrief: begrippen uit les 1–3, de afkortingen van Abrahams en de taalpatronen van Subconscious Impact, ingedeeld in dertien thema's (`themas[].kaarten[]` met term, kern, wanneer, punten, zin, voorbeelden, voorbeeldenLabel, voorbeeld, bron, les) |
| `content/structuren.json` | de vier structuren van les 2: naam, wanneer, delen, stapopdrachten, standaarduitleg bij het juiste antwoord, let op |
| `content/les2/<structuur>.json` | vvv, ver, wen en bluf: 4 sets van 12 opgaven (48 in totaal) |

## Opgaveformaat (content/les1)
Een opgave heeft deze velden: `id` (L1-BP-CODE-NN), `zin`, `patroon`, `signaal`, `stap1.opties[]` en `stap2.opties[]`. Elke optie heeft `type` (juist, bijna1, bijna2 of misgreep), `tekst` en `uitleg`. Verder: `antwoord` (het antwoord van de ander na stap 1), `woorden` (de zin gesplitst op spaties) en `signaalIdx` (de indexen van de signaalwoorden; `[]` bij geen patroon, `null` als er geen signaal is gevonden).

## Opgaveformaat (content/les2)
Een opgave heeft: `id` (L2-VVV-NN, L2-VER-NN, L2-WEN-NN, L2-BLUF-NN), `structuur` (VVV, VER, WEN of BLUF), `situatie`, `zin` (wat de ander zegt) en `stappen[]` (drie stappen, bij BLUF twee), elk met `opties[]` zoals bij les 1 (juist, bijna1, bijna2, misgreep). De juiste opties samen vormen het modelantwoord. VVV, VER en WEN hebben een `afleider` (`tekst`, `uitleg`): een zin die niet in de structuur hoort. BLUF heeft `begraven` (een antwoord in zinnen met de kern ergens in het midden of aan het eind) en `kernIdx`.

Het generatorscript voor les 2 staat niet in de repository; de JSON-bestanden zijn de bron.

## Oefenvormen (de sleutel staat tussen haakjes)
- **Eerst de familie, dan het patroon** (`familie`): kies een familie (Oplossingen, Afwijzingen, Vergelijkingen, Inkledingen, Oordelen of Geen patroon), daarna het patroon binnen die familie.
- **Markeer het signaal** (`signaal`): tik de signaalwoorden aan, daarna kies je het patroon. Goed = minstens één signaalwoord aangetikt en geen woord dat er niet bij hoort.
- **Herken het patroon** (`herken`): vier patronen om uit te kiezen.
- **Twee stappen** (`tweestappen`): een belangmodelvraag, daarna een vervolgvraag naar het belang.

Les 2:
- **Zet in volgorde** (`volgorde`, VVV, VER en WEN): tien zinnen op tafel: de drie delen van het modelantwoord, per deel de twee bijna-goede opties (bijna1 en bijna2) en één zin die er niet bij hoort. Tik de drie beste zinnen in de goede volgorde aan. Goed = de drie juiste zinnen op de juiste plek.
- **Vind de kern** (`kern`, BLUF): een antwoord waarin de kern begraven zit; tik de zin aan die vooraan hoort.
- **Bouw het antwoord** (`bouw`, alle structuren): per stap van de structuur de beste zin kiezen. Wat je in eerdere stappen zei, staat als ‘jij’-ballon in beeld. Na de laatste stap volgt de structuurkaart met het modelantwoord.

## Planning
- Herhalen volgt Leitner-bakken met de intervallen 0, 1, 3, 7, 16, 35 en 75 dagen; vanaf bak 3 geldt een opgave als beheerst. Goed: één bak hoger. Fout: de opgave komt na 10 minuten terug. Er wordt niet meer naar zekerheid gevraagd (sinds 1.6).
- Dagmix van ongeveer 10 minuten, berekend met een geschatte tijd per vorm: familie 20 s, signaal 25 s, herken 15 s, twee stappen 75 s.
  - Eerst de herhalingen, tot ongeveer 7 minuten.
  - Elke nieuwe zin doorloopt de treden familie → signaal → twee stappen. Een trede gaat pas open als de vorige minstens één keer goed was (bak ≥ 1).
  - Nieuwe zinnen komen uit twee patronen tegelijk. Er komen geen nieuwe bij als er al 30 zinnen in de leerfase zitten.
  - Volgorde in de dagmix: eerst de herkenvormen, daarna twee stappen.

## Wijzigingen in 1.9.7 (17-12-2026)
- Nieuw scherm ‘Belangmodelvragen’ (`viewOverzicht`, actie `overzicht`): alle patronen per familie in een tabel met patroon en signaalwoorden, belangmodelvraag en door naar belang, zoals het hulpmiddel Belangmodelvragen v1.3. Te openen vanaf de startpagina (Naslag) en bovenaan de naslag. Een schakelaar toont ook ‘verbergt vaak’ (instelling `toonVerbergt`). Op een smal scherm staat de patroonnaam boven de twee vragen; op een breed scherm is het een gewone tabel. Teksten met ‘ · ’ (Collectief: bewijs en namens) staan op aparte regels.
- index.json: families hebben `kern` en `richting` (uit het hulpmiddel); versie 1.9.7. `minApp` blijft 1.9.
- Voortgang: naast ‘beheerst’ telt de app nu ‘geoefend’ (in minstens één oefenvorm goed, bak ≥ 1). De startpagina toont per les een balk met beide en de aantallen (‘6 beheerst · 120 geoefend · 510 opgaven’) in plaats van alleen een percentage; ook op de lespagina en per set. Beheerst blijft: de eindvorm (twee stappen of bouwen) in bak 3 of hoger. In de analyse staat uitgelegd wat beide betekenen.
- Waarom het eerder op 0% bleef: alleen Twee stappen telde, en een opgave is pas beheerst na drie keer op rij goed. Met 510 opgaven werd een handvol beheerste opgaven afgerond naar 0%.

## Wijzigingen in 1.9.6 (13-12-2026)
- Naslag 1.6: elke kaart in ‘Afkortingen en structuren (Abrahams)’ heeft een veld `wanneer`: in welke situatie je de structuur of techniek inzet. De app toont het direct onder de kern, in een gekleurd blok ‘Wanneer’ (CSS-klasse `.nwanneer`). Het zoekveld doorzoekt ook dit veld.
- Het veld is optioneel; andere kaarten kunnen het later ook krijgen. `minApp` blijft 1.9 (een oudere app slaat het veld over).

## Wijzigingen in 1.9.5 (13-12-2026)
- Zet in volgorde is moeilijker: naast de drie juiste zinnen en de afleider liggen per deel ook de twee bijna-goede opties uit de opgave (10 zinnen bij VVV, VER en WEN). Je kiest dus per deel de beste zin én legt de volgorde. In `volgordeDelen` krijgen bijna-goede zinnen `pos: -2`.
- Terugkoppeling: bij elk kruisje staat waarom de zin niet goed is (uitleg van de bijna-goede optie, van de afleider, of op welke plek een goede zin wel hoort). Pogingen slaan ‘bijna’ op in `gekozen` waar een bijna-goede zin is gelegd.
- Geschatte duur van Zet in volgorde in de dagmix: 45 s (was 30 s).
- VVV: het eerste deel heet ‘Vraag beantwoorden’ (was ‘Vraag’), want daar geef je het antwoord. Aangepast in structuren.json (versie 1.1) en in de naslagkaart VVV. De naam VVV blijft.
- `minApp` blijft 1.9.

## Wijzigingen in 1.9.4 (13-12-2026)
- Goed op een tussenstap (stap 1 van Twee stappen, Eerst de familie en Markeer het signaal, en elke stap behalve de laatste bij Bouw het antwoord): er verschijnt kort een vinkje en na 0,8 seconde volgt vanzelf de volgende stap. De knop ‘Verder naar stap 2’ of ‘Kies het patroon’ komt alleen nog bij een fout antwoord, zodat je de uitleg rustig kunt lezen.
- De duur staat in `AUTODOOR_MS` in app.js. Nieuwe CSS-klasse `.vinkje` (met een rustige variant bij ‘minder beweging’).
- Bij de laatste stap blijft alles zoals het was: oordeel, patroon- of structuurkaart en de knop ‘Volgende’.

## Wijzigingen in 1.9.3 (13-12-2026)
- Vervolgvragen naar het belang: ‘wat is er dan anders’ (Verzoek) en ‘wat zou er voor jou anders moeten’ (Aankondiger) zijn vervangen. Die vragen leverden een beschrijving van de nieuwe situatie op (gedrag) in plaats van het belang. De nieuwe vragen gaan van betekenis naar waarde, met de woorden uit het antwoord van de ander (Vragenarsenaal v1.0).
- Gewijzigd: 20 opgaven in verzoek.json, 22 in aankondiger.json, en lokzinnen met een verzoek of aankondiger in herhaling, langgekoesterd, moeten, oordeel, uitstel, vageaanduiding, versterker en voorkeur. Twee afleiders ‘doorvragen zonder aanleiding’ (AK-23, AK-28) gebruiken de nieuwe standaardvraag van Aankondiger.
- patronen.json: door naar belang bij Verzoek is ‘Wat is daar voor jou belangrijk aan?’, bij Aankondiger ‘Wat is voor jou daarin het belangrijkste?’.
- Naslag 1.5: in ‘Onderzoeken en doorvragen’ twee kaarten erbij, ‘De ui: gedrag, betekenis, waarde’ en ‘Vragen van betekenis naar waarde’; het voorbeeld bij Belangmodelvragen is bijgewerkt.
- De eerste vragen bij Middel en Vage aanduiding (‘Wat moet er na … anders zijn?’) blijven: die vragen naar het gewenste resultaat, niet door naar het belang.
- Geen codewijziging behalve het versienummer; `minApp` blijft 1.9. Item-ID's zijn gelijk gebleven, dus de voortgang blijft staan.

## Wijzigingen in 1.9.2 (12-12-2026)
- Naslag: nieuw thema ‘Combinaties van taalpatronen (Subconscious Impact)’ met 20 volgordes van taalpatronen zoals de sheets ze laten zien (bijv. Trigger + voorstel, Essentievraag → doelvraag, Podiumvraag + support → samenvatting → voorstel), elk met wanneer, de betrokken patronen en voorbeeldzinnen. Voorbeelden die niet letterlijk van de sheets komen, zijn zo gelabeld.
- Elke patroonkaart noemt onder ‘Komt voor in combinatie’ de combinaties waarin het patroon voorkomt.
- ‘Regie voeren met behoud van sympathie’ is verhuisd van Werkwijzen naar Combinaties.

## Wijzigingen in 1.9.1 (12-12-2026)
- Naslag: alle taalpatronen van Subconscious Impact staan nu bij elkaar in één thema, ‘Taalpatronen (Subconscious Impact)’, op alfabet en zonder nummering (26 kaarten). De checkvraag als toevallige passant is samengevoegd met de checkvraag.
- Modellen en stappenplannen staan in ‘Werkwijzen en modellen (Subconscious Impact)’; ‘Onbewuste voorkeuren in taal’ is ongewijzigd. De naslag telt nu twaalf thema's: negen bestaande en drie van Subconscious Impact.
- Geen codewijziging behalve het versienummer; `minApp` blijft 1.9.

## Wijzigingen in 1.9 (11-12-2026)
- Naslag: zes thema's met de taalpatronen uit de sheets van Subconscious Impact (Practitioner dag 1–4, Master dag 1–5): in positie komen; denkbereik vergroten en besluiten; regie houden en aanspreken; weerstand, gelijkwaardigheid en verantwoordelijkheid; niveau 4 en de groep; onbewuste voorkeuren in taal. Alle 22 pulltechnieken staan erin, plus de werkwijzen waarin ze terugkomen (feedforward, weerstand in de groep, regie in een overleg, pullend pushen).
- Nieuw veld `voorbeelden` (lijst) met `voorbeeldenLabel`: de voorbeeldzinnen van de sheets. Het bestaande veld `voorbeeld` bevat bij deze kaarten een eigen voorbeeld uit het roosterwerk. Compliment en Giving feelings worden op de sheets alleen genoemd; dat staat op de kaart.
- Het zoekveld doorzoekt ook de voorbeeldzinnen en de bron. `minApp` is 1.9.

## Wijzigingen in 1.8.2 (11-12-2026)
- Naslag: elk kaartje heeft een voorbeeld (veld `voorbeeld` met `label` en `tekst`), waar mogelijk uit de boeken van Carnegie, Belfort en Abrahams, anders uit de lessen. Het zoekveld doorzoekt ook de voorbeelden.

## Wijzigingen in 1.8.1 (11-12-2026)
- Probleem: na een update kon de telefoon de nieuwe opgaven laden met de oude `app.js` uit de browsercache. De oefeningen van les 2 deden dan niets.
- `index.html` laadt `app.js`, `store.js` en `style.css` nu met `?v=versie`; verhoog dat nummer bij elke versie.
- De service worker haalt eigen bestanden op met `cache: "no-cache"`, zodat hij altijd bij GitHub Pages controleert of er een nieuwere versie is.
- `content/index.json` heeft `minApp`. Is de app ouder dan dat nummer, dan toont hij ‘Nieuwe versie beschikbaar’ met een knop om opnieuw te laden, in plaats van vast te lopen. Verhoog `minApp` als nieuwe inhoud nieuwe code nodig heeft; `APP_VERSIE` staat bovenaan `app.js`.

## Wijzigingen in 1.8 (11-12-2026)
- Naslag: een spiekbrief per thema (niet per les), te openen via het boekje rechtsboven of de knop op de startpagina. Negen thema's: houding en mensbeeld, het model van Belfort, luisteren, onderzoeken en doorvragen, gespreksregie en route, samenvatten en bijstellen, oordelen en twijfel, antwoorden onder druk, en de afkortingen van Abrahams. Met een zoekveld.
- De naslag is alleen lezen; er wordt niets opgeslagen.

## Wijzigingen in 1.7 (11-12-2026)
- Les 2 toegevoegd met drie onderdelen: Vragen beantwoorden en herstellen (VVV en VER), Wat – En dus – En nu, en BLUF. Nieuwe oefenvormen: Zet in volgorde, Vind de kern, Bouw het antwoord.
- Op de lespagina staan alleen nog de oefenvormen die bij de opgaven van dat onderdeel passen.
- Dagmix: een les-2-opgave komt pas in de dagmix als je haar in de les hebt geoefend. Daarna gelden herhalingen en de ladder volgorde/kern → bouwen, net als bij les 1. Les-1-planning ongewijzigd.
- Beheerst-percentage: les 1 telt twee stappen, les 2 telt bouwen (bak ≥ 3).
- Analyse: les-2-structuren staan bij ‘Nieuwe zinnen per patroon’; ‘Twee stappen en bouwen: soort fout’ telt beide.
- supabase.sql is ongewijzigd: het veld patroon krijgt bij les 2 de structuurcode.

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
