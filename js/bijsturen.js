// Bijsturen (SPEC 5.3 en 5.4). Pure rekenfuncties op een plan en lijsten, los te testen.
// Opslaan en het tonen van voorstellen gebeurt in planbeheer.js en de schermen.
//
// Keuzes van de gebruiker (december 2026):
// - Gemiste sleuteltraining: voorstel om te verplaatsen naar een dag binnen 3 dagen,
//   met minstens 48 uur tot de volgende harde training; anders vervalt hij.
// - Te zwaar: twee loopjes achter elkaar minstens 2 punten zwaarder dan verwacht →
//   voorstel om de komende 7 dagen ±20% lichter te maken (2 stappen).
// - Terugkeer na ziek/blessure: trapsgewijs opbouwen, afhankelijk van de duur van de pauze.
import { plusDagen, dagenTussen, weekdagIndex } from './datum.js';
import { isHard, duurMin, bouwTraining, AANPASBAAR, REGELS } from './plan.js';

export const BIJSTUREN = {
  verplaatsMaxDagen: 3,
  teZwaarMarge: 2,
  lichterStappen: -2, // ±20%, als een lichte week
  lichterDagen: 7,
};

// Verwachte zwaarte (1–10) per soort training; test en wedstrijd tellen niet mee
export const VERWACHTE_ZWAARTE = { rustig: 3, loopwandel: 4, versnellingen: 4, lang: 4, drempel: 6, interval: 7, doelblokken: 7 };

const SLEUTELSOORTEN = new Set(['drempel', 'interval', 'lang', 'test', 'doelblokken']);
const alle = (plan) => (plan?.weken ?? []).flatMap((w) => w.trainingen);
const isLoop = (t) => t.type !== 'kracht';
const telt = (t) => t.status !== 'vervallen';

// Sleuteltrainingen in het verleden die niet gelopen en nog niet afgehandeld zijn
export function gemisteSleuteltrainingen(plan, vandaag, pauzes = []) {
  const inPauze = (d) => pauzes.some((p) => d >= p.van && d <= (p.tot ?? '9999'));
  return alle(plan).filter((t) => SLEUTELSOORTEN.has(t.type) && t.sleutel && !t.tussendoel && t.status === 'gepland'
    && t.datum < vandaag && !inPauze(t.datum));
}

// Eerste dag (vanaf vandaag, max 3 dagen na de gemiste datum) waarop de training kan,
// met minstens 48 uur tot de vorige en volgende harde training. null = vervalt.
export function vindInhaaldag(plan, t, beschikbaarheid, vandaag, tempos) {
  const anderen = alle(plan).filter((x) => x.id !== t.id && telt(x));
  for (let i = 1; i <= BIJSTUREN.verplaatsMaxDagen; i++) {
    const d = plusDagen(t.datum, i);
    if (d < vandaag) continue;
    if (!plan.weken.some((w) => d >= w.start && d <= plusDagen(w.start, 6))) continue;
    const b = beschikbaarheid?.[weekdagIndex(d)];
    if (!b?.kan) continue;
    const opDag = anderen.filter((x) => x.datum === d);
    // Een rustige loop mag wijken; een harde of voltooide loop niet
    if (opDag.some((x) => isLoop(x) && (x.status === 'gedaan' || isHard(x)))) continue;
    const kracht = opDag.some((x) => x.type === 'kracht') ? REGELS.krachtMin : 0;
    if (duurMin(t, tempos) + kracht > b.minuten) continue;
    if (anderen.some((x) => isHard(x) && x.datum !== d && Math.abs(dagenTussen(x.datum, d)) < 2)) continue;
    return d;
  }
  return null;
}

// Twee loopjes achter elkaar (met feedback, na 'sinds') minstens 2 punten zwaarder dan verwacht?
export function teZwaarVoorstel(loopjes, feedback, sinds = null) {
  const reeks = loopjes
    .filter((l) => VERWACHTE_ZWAARTE[l.type] != null && (!sinds || l.datum > sinds))
    .map((l) => ({ l, f: feedback.find((x) => x.loopjeId === l.id) }))
    .filter((x) => x.f)
    .sort((a, b) => a.l.datum.localeCompare(b.l.datum));
  if (reeks.length < 2) return null;
  const [a, b] = reeks.slice(-2);
  const teZwaar = (x) => x.f.zwaarte >= VERWACHTE_ZWAARTE[x.l.type] + BIJSTUREN.teZwaarMarge;
  return teZwaar(a) && teZwaar(b) ? { loopjes: [a.l, b.l], totDatum: b.l.datum } : null;
}

// Opbouw na een pauze: factor per week vanaf de dag van terugkeer, en of er daarna een testloop komt
export function opbouwNaPauze(dagen) {
  if (dagen <= 3) return { factoren: [], test: false };
  if (dagen <= 7) return { factoren: [0.75], test: false };
  if (dagen <= 14) return { factoren: [0.5, 0.75], test: false };
  return { factoren: [0.5, 0.75, 1], test: true };
}

// Aanpassingen die ook na het herberekenen van het plan moeten blijven gelden:
// { soort: 'lichter', van, tot, stappen, reden }
// { soort: 'opbouw', van, tot, schaal, reden }
// { soort: 'test', datum, reden }
export function pasAanpassingenToe(plan, aanpassingen, vandaag) {
  if (!plan) return plan;
  for (const a of aanpassingen ?? []) {
    if (a.soort === 'test') {
      if (a.datum < vandaag) continue;
      const week = plan.weken.find((w) => a.datum >= w.start && a.datum <= plusDagen(w.start, 6));
      if (!week || week.trainingen.some((t) => t.datum === a.datum && (t.type === 'test' || t.status === 'gedaan'))) continue;
      const weg = week.trainingen.find((t) => t.datum === a.datum && isLoop(t) && t.status === 'gepland');
      week.trainingen = week.trainingen.filter((t) => t !== weg);
      week.trainingen.push(bouwTraining({
        id: weg?.id ?? `test-${a.datum}`, datum: a.datum, type: 'test', sleutel: true, variant: 0, aanpassing: 0,
        vast: false, status: 'gepland', loopjeId: null, reden: a.reden,
      }));
      week.trainingen.sort((x, y) => x.datum.localeCompare(y.datum));
      continue;
    }
    for (const t of alle(plan)) {
      if (t.status !== 'gepland' || !AANPASBAAR.has(t.type) || t.tussendoel || t.datum < a.van || t.datum > a.tot) continue;
      if (a.soort === 'lichter') t.aanpassing = Math.min(t.aanpassing ?? 0, a.stappen);
      if (a.soort === 'opbouw') t.schaal = a.schaal;
      t.reden = a.reden;
      Object.assign(t, bouwTraining(t));
    }
  }
  return plan;
}
