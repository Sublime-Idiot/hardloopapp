# Beslissingen hardloopapp

Keuzes die niet in `SPEC.md` staan, of die SPEC openliet. Gemaakt tijdens het bouwen (december 2026).

**Wie besliste:**
- **Jullie** = gekozen door Kaz en/of zijn vriendin.
- **Claude** = door Claude gekozen en daarna gemeld; zonder bezwaar overgenomen, maar vrij aan te passen.

Bij twijfel over een keuze: hier kijken, en bij een wijziging dit bestand bijwerken.

---

## Tempo's en niveau

| Keuze | Wie | Waar in de code |
|---|---|---|
| VDOT volgens de formules van Daniels en Gilbert. Drempel = 88%, interval = 97,5%, herhaling = interval min 15 s/km, marathon uit de voorspelde marathontijd. Gecontroleerd tegen de Daniels-tabel voor VDOT 30–60: verschil hooguit 1 s. | Claude | `js/vdot.js`, tests in `js/tests.js` |
| **Rustig tempo = de tabelwaarde (70% van de VDOT) ±15 s/km.** Daniels' tekst noemt 59–74%, maar dat bereik bleek te breed. De vriendin koos optie B. | Jullie | `js/vdot.js` (`INTENSITEIT`) |
| Een recente prestatie mag **max. 8 weken** oud zijn. Een oudere telt als voorlopige schatting, en de eerste sleuteltraining wordt dan een testloop. | Jullie | `js/niveau.js` |
| Het niveau komt altijd uit de **nieuwste** prestatie: testloop, wedstrijd of de tijd uit de onboarding. Oude records tellen niet mee. | Claude | `js/niveau.js`, `js/uitslagen.js` |
| Trainingen bewaren het *soort* tempo (zone), niet de seconden. Het tempo wordt berekend bij het tonen, dus een nieuwe testloop werkt alle komende trainingen bij. | Claude | `js/plan.js` |

## Onboarding

| Keuze | Wie | Waar |
|---|---|---|
| Ervaring = niveau (beginner / loopt regelmatig / ervaren) + km per week. | Jullie | `js/schermen/onboarding.js` |
| Beschikbaarheid per weekdag (aan/uit + minuten) zit al in de onboarding. | Jullie | idem |
| Start to Run: geen wedstrijddatum en geen prestatie vragen. | Jullie | idem |
| **Doeltijd (feedback dec 2026):** optioneel bij de wedstrijddatum. Tempo's blijven op haar huidige niveau. In de intervalweken van de specifieke fase (om de week) komt doeltempo-werk: doel vanaf 15 km → het laatste deel van de lange duurloop op doeltempo (20%, max. 5 km, max. de helft); korter doel → de intervallen worden doeltempo-blokken (800 m bij een doel onder 8 km, anders 1 km). Vandaag en Profiel tonen de doeltijd naast de voorspelling. | Jullie | `js/schermen/onboarding.js`, `js/plan.js` |
| **Veiligheidsgrens doeltempo:** nooit sneller dan het drempeltempo (doel vanaf 15 km) of het intervaltempo (korter). Is het doel sneller, dan lopen de blokken op die grens en staat er "nog ambitieus". | Jullie | `js/niveau.js` (`doeltempo`) |

## Plan maken

| Keuze | Wie | Waar |
|---|---|---|
| **Plafond weekvolume per doel:** 5 km 30, 10 km 40, halve 50, marathon 65 km/week; een eigen afstand ertussenin. Nooit meer dan de beschikbare minuten toelaten. | Jullie | `js/plan.js` (`PLAFOND_KM`) |
| **Basisfase:** alleen rustig lopen, plus 1× per week een duurloop met versnellingen. De enige sleuteltraining is dan de lange duurloop. | Jullie | `js/plan.js` |
| **Start to Run:** 10 weken, 3× per week, van 8×(1 min lopen / 1,5 min wandelen) naar 30 min aaneen. | Jullie | `js/plan.js` (`STR_SCHEMA`) |
| **Te kort plan** (minder dan 6/8/10/14 weken voor 5 km/10 km/halve/marathon): waarschuwen en toch maken. De basisfase vervalt. | Jullie | `js/plan.js` (`MIN_WEKEN`) |
| **Lange duurloop (doelen onder 15 km en de marathon):** max. 30% van het *geplande* weekvolume, en nooit meer dan **40%** van wat ze werkelijk loopt. Beperkt haar tijd het volume, dan meldt het Plan-scherm dat. | Jullie | `js/plan.js` (`REGELS.langMaxBeperkt`) |
| **Lange duurloop bij doelen van 15 km tot de marathon (feedback 25 dec 2026):** eigen opbouw, los van het weekvolume, tot 90% van de afstand (halve: 19 km), ongeveer 2 weken voor de wedstrijd. Per keer max. 10% verder dan de langste loop tot dan toe en niet sneller dan nodig. Startpunt: langste loop van de afgelopen 30 dagen (loopjes of opgegeven in het profiel), anders 30% van haar km per week. De 30%- en 40%-regel gelden hier niet; bij 3 loopdagen kan de lange duurloop daardoor rond 60% van de week worden. | Jullie (details: Claude) | `js/plan.js` (`langeOpbouw`) |
| De beschikbare minuten begrenzen deze lange duurloop niet: ze zoekt er zelf een moment voor. Het Plan-scherm noemt de duur. Uitzondering: een week waarvoor ze zelf minuten invult. | Jullie | `js/plan.js`, `js/schermen/plan.js` |
| Lange duurloop: 75% in een lichte week, 60% bij het afbouwen. Vanaf 16 km altijd helemaal rustig; doeltempo komt dan in blokken op de kwaliteitsdag. | Claude, binnen het akkoord op "langste lopen rustig" | `js/plan.js` (`REGELS`) |
| **Tussendoel (feedback 25 dec 2026):** optioneel, afstand + datum, minstens 2 weken voor de wedstrijd. Vervangt de lange duurloop en de kwaliteitstraining van die week. Keuze *als training* (rustig, standaard) of *voluit* (wedstrijd, telt als test, daarna een week zonder kwaliteitstraining). Ligt vast op zijn datum. | Jullie (keuze en details: Claude) | `js/plan.js`, `js/schermen/onboarding.js` |
| Nieuwe planregels werken een bestaand plan één keer bij bij het openen, met een melding op Vandaag. Verhoog daarvoor `PLAN_REGELS`. De opbouw past zich niet vanzelf aan als ze lange duurlopen mist; wel bij elke herberekening. | Claude | `js/planbeheer.js` (`werkOudPlanBij`) |
| 80/20 wordt per week afgedwongen: is meer dan 20% van de looptijd hard, dan wordt de kwaliteitstraining ingekort. Lange duurloop en 80/20 worden samen herhaald tot beide kloppen. Speelt bij weinig loopdagen. | Claude (dec 2026) | `js/plan.js` (`REGELS.hardMax`) |
| **Krachtdag (feedback dec 2026):** vanaf 4 beschikbare dagen wordt één dag een krachtdag (bij 4 dagen dus 3 loopdagen + 1 krachtdag). Eerst een dag die niet vóór een sleuteltraining valt, de kortste eerst. Valt elke vrije dag vóór een sleuteltraining, dan de dag vóór de tempotraining (nooit vóór de lange duurloop). Bij 3 dagen: kracht op een rustige loopdag, zoals voorheen. | Jullie (volgorde en uitzondering: Claude, met akkoord) | `js/plan.js` (`weekIndeling`) |
| **Week aanpassen (feedback dec 2026):** per week eigen dagen en minuten; het normale weekschema blijft het uitgangspunt. *Minder* = de kortste rustige loop (of duurloop met versnellingen) vervalt. *Meer* = een extra rustige loop op een vrije dag, even lang als de andere rustige lopen (korter als de minuten dat vragen). Geen vrije dag of geen rustige loop: de app meldt het. Niet bij Start to Run. | Jullie | `js/plan.js`, `js/schermen/weekaanpassen.js` |
| Startvolume minimaal 8 km/week. Max. loopdagen: 3 / 4 / 5 (beginner / regelmatig / ervaren). Kracht: 1× (beginner) of 2× per week. | Claude | `js/plan.js` |
| Fases: afbouwen 2 weken (1 bij een plan korter dan 10 weken), de rest in drieën over basis / opbouw / specifiek. In de specifieke fase wisselen interval en drempel af. | Claude | `js/plan.js` (`fasesVoor`) |
| Elke 4e week 20% lichter. Afbouwen: 70% in de week voor de wedstrijd. De wedstrijdweek heeft één kort tempo, minstens 3 dagen vooraf, plus max. 2 korte rustige lopen. | Claude | `js/plan.js` |
| Interval: dribbelpauze half zo lang als het blok. | Claude | `js/plan.js` (`bouwTraining`) |
| Lichter/zwaarder: 10% per stap, max. 2 stappen. Bij tempoblokken, intervallen en lopen/wandelen: 1 herhaling per stap. | Claude | `js/plan.js` |
| Herberekenen (na een profiel- of beschikbaarheidswijziging) houdt alleen voltooide en vastgezette trainingen vast. Handmatig aangepaste trainingen die niet vastgezet zijn, worden opnieuw ingedeeld. | Claude | `js/plan.js` (`herbereken`) |

## Score na de training

| Keuze | Wie | Waar |
|---|---|---|
| **Glijdend:** een km binnen het doelbereik = vol punt; daarbuiten nemen de punten af tot 0 bij 15 s ernaast. Tempo-onderdelen tellen 3× zo zwaar als in- en uitlopen. Totaal: 75% tempo, 25% afstand (vol vanaf 95% van de geplande afstand). | Jullie | `js/score.js` (`SCORE`) |
| **Intervallen en tempoblokken:** het gemiddelde van het hele deel, tegen het verwachte gemiddelde inclusief dribbelpauzes, met een marge van ±10 s. | Jullie | `js/score.js` |
| **Testloop:** afgemaakt en gelijkmatig (verschil tussen snelste en langzaamste km tot 10 s = vol, 0 bij 40 s). **Wedstrijd:** tegen de voorspelde tijd. | Jullie (gelijkmatigheidsgrenzen: Claude) | `js/score.js` |
| Een extra loopje zonder geplande training krijgt geen score. | Jullie | `js/score.js` |
| Doelbereik voor drempel, interval en doeltempo: doeltempo ±5 s. Labels: 85+ Goed uitgevoerd, 70+ Netjes, 50+ Wisselend, daaronder Anders dan gepland. | Claude | `js/score.js` |
| De score rekent met het niveau dat gold **op de dag van het loopje**. Een latere testloop verandert oude scores dus niet. | Claude | `js/niveau.js` (`niveauOp`) |
| Op Vandaag staat een link "Gelopen? Voer je loopje in". Dat is een toevoeging aan het design. | Claude | `js/schermen/vandaag.js` |
| **Andere training (feedback ronde 2, dec 2026):** naast loopjes kan ze een andere training invoeren (dansles, fietsen, zwemmen, anders) met minuten en zwaarte 1–10. Die vervangt alleen een **rustige loop** op dezelfde dag; die loop telt dan als gedaan. Een sleuteltraining blijft open en wordt zoals altijd voorgesteld om in te halen. Geen score. Telt (nog) niet mee bij "te zwaar". Links "Iets anders gedaan?" op Vandaag, Loopjes en de training zijn een toevoeging aan het design. | Jullie (soorten en plek van de links: Claude) | `js/activiteiten.js`, `js/schermen/activiteit.js` |

## Bijsturen

| Keuze | Wie | Waar |
|---|---|---|
| **Gemiste sleuteltraining:** voorstel om te verplaatsen naar een dag binnen 3 dagen, met 48 uur rust tot de vorige en volgende harde training. Past dat niet, dan vervalt hij. Een verplaatste training wordt automatisch vastgezet. | Jullie (vastzetten: Claude) | `js/bijsturen.js`, `js/planbeheer.js` |
| **Verwachte zwaarte (1–10):** rustig 3, lopen/wandelen 4, versnellingen 4, lang 4, tempo 6, interval 7. Test en wedstrijd tellen niet mee. | Jullie | `js/bijsturen.js` (`VERWACHTE_ZWAARTE`) |
| Doeltempo-blokken: verwachte zwaarte 7 (zoals interval), en een gemiste doeltempo-training kan worden ingehaald zoals een sleuteltraining. | Claude (dec 2026) | `js/bijsturen.js` |
| **Te zwaar:** twee keer achter elkaar 2+ punten boven verwacht → voorstel om de komende 7 dagen ±20% lichter te maken (2 stappen). Pas na akkoord. | Jullie | `js/bijsturen.js` |
| **Terugkeer na ziek/blessure:** tot 3 dagen gewoon verder; 4–7 dagen 1 week 75%; 8–14 dagen 50% → 75%; langer 50% → 75% → 100% en daarna een testloop. Weken tellen vanaf de dag dat ze weer fit is. | Jullie (tellen vanaf fit: Claude) | `js/bijsturen.js` (`opbouwNaPauze`) |
| Testloop automatisch in de eerste lichte week vanaf 6 weken na de vorige test (dus 6–9 weken), nooit bij het afbouwen. | Claude | `js/plan.js` (`REGELS.testMinWeken`) |
| Bijsturingen (lichter, opbouw, zelf ingeplande testloop) blijven gelden na herberekenen, en stapelen. | Claude | `js/bijsturen.js` (`pasAanpassingenToe`) |
| Meldingen op Vandaag blijven staan tot ze op "Oké" tikt. | Claude | `js/planbeheer.js` |

## Krachttraining, voortgang, back-up

| Keuze | Wie | Waar |
|---|---|---|
| **Twee routines A/B** zonder materiaal, afwisselend. A: squat, uitvalspas, bil-brug, plank, zijplank, kuitheffen. B: step-up, eenbenige deadlift, clamshell, dead bug, bird dog, eenbenig kuitheffen. Eigen samenstelling, niet uit een andere app. | Jullie | `js/kracht.js` |
| Kracht zwaarder per 4 weken: eerst +2 herhalingen of +10 s, vanaf week 9 een derde set. | Claude | `js/kracht.js` |
| Weekoverzicht: te openen door op de weekbalkjes op Vandaag te tikken. | Jullie | `js/schermen/week.js` |
| Back-upherinnering op Vandaag als de laatste back-up ouder is dan 30 dagen. Niet bij voorbeeldgegevens. | Jullie | `js/backup.js` |
| Grafieken als eigen SVG, zonder bibliotheek. Roze en paars gecontroleerd op contrast en kleurenblindheid. | Claude | `js/schermen/grafiek.js` |

## Techniek en online

| Keuze | Wie | Waar |
|---|---|---|
| Profielknop (poppetje) rechtsboven op Vandaag. SPEC vraagt erom, het design had hem niet. | Claude | `js/schermen/vandaag.js` |
| Service worker: lokaal (localhost) eerst het netwerk. Online eerst de cache, en op de achtergrond de nieuwste versie ophalen en bewaren (vanaf versie 4, dec 2026). Bij installeren alles vers ophalen (`cache: 'reload'`): versie 3 zette door de tijdelijke opslag van de browser een oude `plan.js` in de nieuwe cache. Een al geopende app krijgt nieuwe code pas bij de volgende keer openen. **Verhoog `VERSIE` bij elke wijziging die online gaat.** | Claude | `sw.js` |
| Icoon: een eenvoudige versie van de trainingsbalk (paars-roze-paars). Voorlopig, geen afgesproken ontwerp. | Claude | `icons/` |
| Gaat het tonen van een scherm mis, dan verschijnt "Oeps" met de foutmelding in plaats van een leeg scherm. Oude voorbeeldgegevens uit stap 1 worden bij het openen opgeruimd. | Claude | `js/app.js`, `js/store.js` |
| Online via GitHub Pages, openbare repository `Sublime-Idiot/hardloopapp`, inclusief CLAUDE.md, SPEC.md en het design. Commits met het afschermadres van GitHub. `.claude/` en back-upbestanden blijven buiten git. | Jullie | `.gitignore` |
| De projectmap staat in Proton Drive. Conflictkopieën (`… (# Name clash …).js`) blijven buiten git. Na wijzigingen controleren of alles nog in de bestanden staat: de synchronisatie heeft één keer een oudere versie teruggezet. | Claude (dec 2026) | `.gitignore` |

## Garmin-koppeling (dec 2026)

| Keuze | Wie | Waar |
|---|---|---|
| Via Garmins persoonlijke API. Garmin staat geen verzoeken vanuit een webpagina toe (CORS), daarom een eigen **Cloudflare Worker** als doorgeefluik: bewaart niets, alleen verzoeken vanaf de app (en localhost), alleen de nodige paden. | Jullie (Worker: Claude) | `garmin/worker.js`, Worker `garmin-hardloopapp` |
| De sleutel staat alleen op haar telefoon, apart van de rest (`hardloopapp-geheim`), en gaat **nooit mee in een back-up**. Geldig tot: zelf in te vullen (standaard 1 jaar); 21 dagen vooraf een melding. Het token (24 uur) vraagt de app zelf aan. | Jullie (21 dagen: Claude) | `js/store.js`, `js/garmin.js` |
| Ophalen bij het openen van de app (hooguit eens per 15 min) en met "Nu ophalen" (Profiel, Loopjes). De eerste keer vanaf de start van het plan, daarna vanaf 3 dagen voor de vorige keer. | Jullie (15 min, 3 dagen: Claude) | `js/garmin.js` |
| Een loopje wordt gekoppeld aan de open training van die dag. Een zelf ingevoerd loopje van dezelfde dag en ongeveer dezelfde afstand (±10%, min. 0,5 km) wordt aangevuld, niet verdubbeld. Testloop/wedstrijd tellen als uitslag zoals bij handmatige invoer. | Jullie (marges: Claude) | `js/garmin.js` |
| Dans, fietsen, zwemmen en cardio komen binnen als andere training (vervangt een rustige loop, zie hierboven); zwaarte vult ze zelf in. Wandelen en kracht komen niet binnen. | Jullie (welke soorten: Claude) | `js/garmin.js` (`andereSoort`) |
| Hartslag en Training Effect worden alleen getoond; schema en score doen er niets mee (besluit: eerst Garmin, schema aanpassen later). | Jullie | `js/schermen/loopje.js` |
| Tijden per km komen uit het horlogebestand (FIT), want Garmin levert ze niet los (404). Pauzes (gat > 10 s) tellen niet mee. Ophalen met `Accept: */*` (een specifiek type gaf 406). | Claude | `js/fit.js` |

