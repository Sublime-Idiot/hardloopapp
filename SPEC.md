# Bouwopdracht hardloopapp

## 1. Doel
Een persoonlijke hardloopcoach voor één loopster met een Garmin Forerunner 165 en een Android-telefoon. De app maakt een trainingsplan richting een doel (bijvoorbeeld een halve marathon), past dat plan aan op wat er gebeurt, en laat zien hoe ze vooruitgaat.

Deze eerste versie werkt **zonder Garmin-koppeling**: met voorbeeldloopjes en handmatige invoer. De koppeling komt later (zie hoofdstuk 7).

## 2. Features in deze versie

### Start en plan
1. **Profiel bij de start** (onboarding): ervaring, doel, wedstrijddatum, recente prestatie, weekschema.
2. **Plantypes:** beginnen met hardlopen (Start to Run), 5 km, 10 km, halve marathon, marathon, eigen afstand tot 60 km.
3. **Vandaag-scherm** met de training van vandaag, plus een **planoverzicht** van alle weken.
4. **Sleuteltrainingen** (de belangrijkste 1–2 per week) duidelijk gemarkeerd.
5. **Weekoverzicht:** wat ze deze week deed en wat er nog komt.

### Flexibel plannen
6. **Beschikbaarheid per dag:** per weekdag aangeven of ze kan lopen en hoeveel minuten.
7. **Trainingen verschuiven, vastzetten of vervangen** door een andere van hetzelfde type.
8. **Ziekte of blessure melden:** het plan pauzeert en bouwt daarna rustig weer op.
9. **Eén training lichter of zwaarder maken.**

### Tempo en testen
10. **Persoonlijke looptempo's** op basis van haar conditie (zie 5.1).
11. **Testloop elke ±8 weken** die de tempo's bijwerkt (ook zelf in te plannen).
12. **Huidig niveau op het startscherm** (drempeltempo).

### Na de training
13. **Tijden per kilometer in kleur** (rustig = paars, tempo = roze).
14. **Score van 0–100** voor hoe goed de training is uitgevoerd (zie 5.5).
15. **Hoe zwaar voelde het** (1–10) en **hoe voel je je** (5 smileys).
16. **Voorstel om het plan aan te passen** als trainingen steeds te zwaar voelen.

### Wedstrijden en voortgang
17. **Voorspelde finishtijd** die meegroeit met haar niveau.
18. **Wedstrijduitslagen** koppelen aan een doel; **oude records** handmatig invoeren.
19. **Alle loopjes op een rij** (de kaart met route volgt met de Garmin-koppeling).
20. **Inzicht in vooruitgang:** niveau over tijd, kilometers per week.

### Extra
21. **Krachtoefeningen voor hardlopers** in het schema (1–2 keer per week, ±20 min).
22. **Rekenhulpen:** tempo ↔ tijd ↔ afstand, en finishtijd voorspellen uit een recente tijd.
23. **Back-up:** alle gegevens exporteren naar en importeren uit een bestand (bescherming tegen gegevensverlies, omdat alles alleen op de telefoon staat).

### Niet in deze versie (komt met of na de Garmin-koppeling)
- Loopjes automatisch binnenhalen, route op een kaart.
- Trainen op hartslag, slaap en herstel meenemen, tempo aanpassen aan weer en wind.
- Kiezen welke opname telt bij dubbele opnames (vervalt: er is maar één bron).

## 3. Schermen
Onderaan een vaste navigatie met vier tabs: **Vandaag · Plan · Loopjes · Voortgang**. Profiel en instellingen via een knop rechtsboven op Vandaag.

- **Onboarding** (eerste keer): in een paar stappen het profiel invullen. Zonder recente prestatie: start met een testloop.
- **Vandaag:** datum en weeknummer, de training van vandaag (naam, afstand, duur, onderdelen met tempo), knoppen Verschuiven en Lichter maken, drempeltempo, voorspelde finishtijd, weekbalkjes. Op een rustdag: "Rustdag" en de eerstvolgende training.
- **Plan:** alle weken van het plan, per week de trainingen. Tikken op een training opent de details met Verschuiven, Vastzetten, Vervangen, Lichter, Zwaarder.
- **Na de training:** score, totaal (km, tijd, gemiddeld tempo), staafjes per km in kleur, zwaarte 1–10 als schuif, 5 smileys, knop Opslaan.
- **Loopjes:** lijst van alle loopjes (nieuwste boven), met knop "Loopje toevoegen" (datum, type, afstand, tijd, optioneel tijden per km).
- **Voortgang:** drempeltempo en voorspelde finishtijd over tijd, kilometers per week, records.
- **Profiel en instellingen:** profiel aanpassen, beschikbaarheid, ziek/blessure melden, testloop inplannen, rekenhulpen, back-up.

## 4. Design (concept 2b: donker sportief, roze en paars)
Referentie: `design/concept-2b.html` (open in de browser). Volg die zo dicht mogelijk.

| Rol | Kleur |
|---|---|
| Achtergrond | `#0b0b0c` |
| Vlak (tegels) | `#161618` |
| Lijnen, lege balkjes | `#27272a` |
| Rand knoppen | `#3f3f46` |
| Tekst | `#f4f4f5` |
| Tekst gedempt | `#a1a1aa` |
| Tekst extra gedempt | `#71717a` |
| Accent (tempo, selectie, hoofdknop) | roze `#ff4fa8` |
| Tekst op roze | `#0b0b0c` |
| Rustig (in- en uitlopen, rustige km) | paars `#6d4bd8` |
| Overige trainingsdagen in de week | donkerpaars `#4c3a8f` |
| Label "rustig" | lichtpaars `#a78bfa` |

- **Lettertypen:** Barlow Condensed (600, 800) voor koppen en grote cijfers; Barlow (400, 500, 600) voor tekst. Lokaal als woff2.
- **Stijl:** grote, smalle cijfers in hoofdletters voor trainingsnamen en scores; afgeronde pil-knoppen; geen schaduwen of verlopen kleuren.
- **Bediening:** alle tikvlakken minstens 44 px; contrast voldoende op donker.
- Eén thema (donker), geen licht/donker-schakelaar.

## 5. Trainingslogica
Baseer de logica op gepubliceerde, gangbare methodes. Houd het eenvoudig en uitlegbaar; elke aanpassing van het plan krijgt een korte reden in gewone taal.

### 5.1 Tempo's (VDOT van Jack Daniels)
- Bereken een VDOT-waarde uit een recente prestatie (afstand + tijd) met de formules van Daniels en Gilbert.
- Leid daaruit de trainingstempo's af: **rustig (E)**, **marathon (M)**, **drempel (T)**, **interval (I)**, **herhaling (R)**.
- Leid de **voorspelde finishtijd** voor de doelafstand af uit dezelfde VDOT.
- **Controleer** de berekening tegen de gepubliceerde VDOT-tabel: VDOT 40 hoort ongeveer 5 km in 24:08, 10 km in 50:03 en een halve marathon in 1:50:59 te geven. Schrijf hier een kleine test voor.
- Geen recente prestatie? Dan is de eerste training een testloop (5 km zo hard als het verantwoord gaat, na een warming-up).

### 5.2 Plan opbouwen
- Fases: **basis → opbouw → specifiek → afbouwen (taper)**, verdeeld over de weken tot de wedstrijddatum.
- Verdeling **ongeveer 80% rustig, 20% hard** (gemeten in tijd).
- **1–2 sleuteltrainingen per week:** een kwaliteitstraining (drempel of interval) en de lange duurloop. Nooit twee harde dagen achter elkaar.
- **Weekvolume** stijgt geleidelijk (maximaal ±10% per week); **elke 3e of 4e week is lichter** (±20–25% minder).
- **Lange duurloop** maximaal ±30% van het weekvolume.
- **Taper:** laatste 1–2 weken volume omlaag, wat intensiteit houden.
- **Start to Run:** wandel-/hardloopblokken die per week langer hardlopen.
- **Krachttraining:** 1–2 keer per week ±20 minuten, op een rustige dag of rustdag, niet de dag voor een sleuteltraining.
- Houd je aan haar **beschikbaarheid**: alleen trainingen op dagen dat ze kan, binnen haar minuten.

### 5.3 Bijsturen
- **Gemiste training:** niet inhalen door te stapelen. Een gemiste sleuteltraining mag naar de eerstvolgende beschikbare dag als er minstens 48 uur zit tot de volgende harde training; anders vervalt hij.
- **Te zwaar:** als de zwaarte twee keer achter elkaar minstens 2 punten hoger is dan verwacht voor dat type training, **stel voor** de komende week lichter te maken. Zij bevestigt; de app past niets zonder haar akkoord aan.
- **Ziek of blessure:** plan pauzeert. Bij terugkeer opbouwen, bijvoorbeeld 50% → 75% → 100% van het volume, afhankelijk van hoe lang de pauze duurde. Bij blessure: adviseer bij aanhoudende klachten een arts of fysiotherapeut.
- **Lichter/zwaarder maken:** ±10–15% duur of afstand, en voor kwaliteitstrainingen eventueel de tempo's iets ruimer.

### 5.4 Testloop
- Elke ±8 weken een testloop (5 km), automatisch ingepland in een lichte week. Uitkomst → nieuwe VDOT → nieuwe tempo's en voorspelling.
- Een wedstrijduitslag telt ook als test.

### 5.5 Score (0–100)
- Per onderdeel van de training: lag het tempo binnen het doelbereik, en is de afstand/duur gehaald?
- Weeg tempo-onderdelen (sleutelstukken) zwaarder dan in- en uitlopen.
- Geef naast het getal één zin uitleg (bijvoorbeeld "Tempoblok netjes rond 5:35, inlopen iets te snel").

## 6. Gegevens
- Alles via één opslagmodule in localStorage, met een **versienummer** in het opgeslagen formaat (voor latere wijzigingen).
- Hoofdonderdelen: profiel, beschikbaarheid, plan (weken en trainingen), loopjes, feedback (zwaarte, gevoel), testresultaten, records, pauzes (ziek/blessure).
- **Voorbeeldgegevens:** bij eerste start optioneel laden ("Probeer met voorbeeldgegevens"), met een paar weken realistische loopjes, zodat alle schermen te testen zijn. Duidelijk wisbaar.
- **Back-up:** exporteren naar een JSON-bestand en weer importeren.

## 7. Databronnen (voorbereiding op Garmin)
- Maak een aparte laag voor loopjes met een vaste vorm (datum, type, afstand, duur, tijden per km, optioneel route en hartslag) en een veld **bron** (`voorbeeld`, `handmatig`, later `garmin`).
- Schermen lezen alleen via die laag, nooit rechtstreeks uit een bron.
- De Garmin-koppeling komt later via de persoonlijke Garmin API. Daarvoor is waarschijnlijk een kleine server nodig, omdat de sleutel niet in de app mag staan. Bouw daar nu niets voor, maar houd de laag zo dat een Garmin-bron later alleen loopjes toevoegt.

## 8. Bouwvolgorde
Bouw in deze stappen. Na elke stap lokaal testen, pas daarna verder.

1. **Basis:** projectstructuur, PWA (manifest, service worker, iconen), lettertypen, design, navigatie met vier tabs, opslagmodule, voorbeeldgegevens. Vandaag-scherm met voorbeeldtraining.
2. **Profiel en tempo's:** onboarding, VDOT-berekening met test, tempo's, voorspelling, rekenhulpen.
3. **Plan:** plangenerator (5.2), Plan-scherm, beschikbaarheid, verschuiven/vastzetten/vervangen/lichter/zwaarder.
4. **Na de training en loopjes:** feedbackscherm, score, loopjeslijst, handmatig toevoegen.
5. **Bijsturen:** gemiste trainingen, voorstel bij te zwaar, ziek/blessure, testloop elke 8 weken, uitslagen en records.
6. **Voortgang en extra's:** voortgangsscherm, weekoverzicht, krachtoefeningen, back-up. Daarna online via GitHub Pages.
