# Hardloopapp — werkafspraken voor Claude Code

Lees dit bestand en `SPEC.md` voordat je iets bouwt. `SPEC.md` is de volledige bouwopdracht. `BESLISSINGEN.md` bevat de keuzes die daarna zijn gemaakt (tempo's, plan, score, bijsturen); lees die ook en werk hem bij als een keuze verandert.

## Over het project
- Persoonlijke hardloopcoach-app voor één gebruiker (mijn vriendin). Geen accounts, geen andere gebruikers.
- Installeerbare web-app (PWA) voor Android via Chrome, online via GitHub Pages.
- Alle gegevens blijven op haar telefoon (localStorage). Geen server, geen tracking.
- De Garmin-koppeling komt later. Bouw nu met voorbeeldgegevens en handmatige invoer, maar zo dat een Garmin-bron er later in past zonder herbouw (zie SPEC.md, "Databronnen").

## Over mij
- Ik heb geen programmeerervaring, maar begrijp veel technische termen.
- Leg bij elke stap kort uit wat je doet en waarom, in het Nederlands.
- Werk in kleine stappen. Na elke stap: laat me lokaal testen voordat je verdergaat of iets online zet.

## Techniek
- Gewone HTML, CSS en JavaScript. Geen framework, geen build-stap, geen npm-pakketten nodig om te draaien.
- Lettertypen lokaal als woff2 in `fonts/` (niet via Google Fonts laden), zodat de app offline werkt.
- Service worker (`sw.js`) met cache voor offline gebruik. **Verhoog het versienummer in `sw.js` bij elke wijziging die online gaat**, anders toont de telefoon de oude versie.
- Bewaar gegevens via één module (`store.js` of vergelijkbaar), nooit verspreid `localStorage`-aanroepen.
- Alle tekst in de app in het Nederlands. Tempo's als min:sec per km (bijv. 5:35 /km), afstanden met komma (8,0 km).

## Regels
- Zet nooit sleutels, wachtwoorden of persoonlijke gegevens in de code of in git. De repository is openbaar.
- Verander niets aan het gekozen design zonder het te vragen. De referentie staat in `design/concept-2b.html`.
- Twijfel je over trainingslogica of een keuze in SPEC.md: vraag het, gok niet.
