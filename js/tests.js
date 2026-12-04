// Kleine tests voor de rekenkern. Draait in de browser (tests.html) en met Node:
//   node js/tests.js
import { vdotUit, voorspel, tempos } from './vdot.js';
import { leesTijd, tijd, tempo } from './opmaak.js';
import { maakPlan, herbereken, duurMin, isHard, zoneTempo, bouwTraining } from './plan.js';
import { plusDagen, dagenTussen, weekdagIndex } from './datum.js';
import { berekenScore, verdeelSplits } from './score.js';
import { gemisteSleuteltrainingen, vindInhaaldag, teZwaarVoorstel, opbouwNaPauze, pasAanpassingenToe } from './bijsturen.js';

const resultaten = [];
function test(naam, ok, detail) {
  resultaten.push({ naam, ok, detail });
}
function binnen(naam, gekregen, verwacht, marge, toon = tijd) {
  test(naam, Math.abs(gekregen - verwacht) <= marge,
    `kreeg ${toon(gekregen)}, verwacht ${toon(verwacht)} (marge ${marge} s)`);
}

// Gepubliceerde VDOT-tabel (Daniels): VDOT 40
binnen('VDOT 40 → 5 km', voorspel(40, 5000), leesTijd('24:08'), 10);
binnen('VDOT 40 → 10 km', voorspel(40, 10000), leesTijd('50:03'), 15);
binnen('VDOT 40 → halve marathon', voorspel(40, 21097.5), leesTijd('1:50:59'), 30);
binnen('VDOT 40 → marathon', voorspel(40, 42195), leesTijd('3:49:45'), 60);

// Omgekeerd: 5 km in 24:08 hoort VDOT ±40 te geven
const v = vdotUit(5000, leesTijd('24:08'));
test('5 km in 24:08 → VDOT 40', Math.abs(v - 40) < 0.2, `kreeg ${v.toFixed(2)}`);

// Trainingstempo's tegen de Daniels-tabel (E/L per mijl omgerekend naar km, T en I per 1000 m)
const perMijl = (tekst) => leesTijd(tekst) / 1.609344;
const TABEL = [
  { vdot: 36, rustig: perMijl('10:40'), drempel: leesTijd('5:33'), interval: leesTijd('5:07') },
  { vdot: 40, rustig: perMijl('9:50'), drempel: leesTijd('5:06'), interval: leesTijd('4:42') },
  { vdot: 50, rustig: perMijl('8:14'), drempel: leesTijd('4:15'), interval: leesTijd('3:55') },
];
for (const rij of TABEL) {
  const t = tempos(rij.vdot);
  const midden = (t.rustig[0] + t.rustig[1]) / 2;
  binnen(`VDOT ${rij.vdot} → rustig (midden bereik)`, midden, rij.rustig, 3, tempo);
  test(`VDOT ${rij.vdot} → rustig bereik is ±15 s`, Math.round(t.rustig[0] - t.rustig[1]) === 30,
    `${tempo(t.rustig[1])}–${tempo(t.rustig[0])}`);
  binnen(`VDOT ${rij.vdot} → drempeltempo`, t.drempel, rij.drempel, 2, tempo);
  binnen(`VDOT ${rij.vdot} → intervaltempo`, t.interval, rij.interval, 2, tempo);
}

// Logische volgorde
const t = tempos(40);
test('Volgorde tempo\'s rustig > marathon > drempel > interval > herhaling',
  t.rustig[1] > t.marathon && t.marathon > t.drempel && t.drempel > t.interval && t.interval > t.herhaling,
  Object.entries(t).map(([k, w]) => `${k} ${[].concat(w).map(tempo).join('–')}`).join(', '));

// Invoer lezen
test('leesTijd', leesTijd('1:50:59') === 6659 && leesTijd('24:08') === 1448 && leesTijd('abc') === null, '');

// ---------- Plangenerator (SPEC 5.2) ----------
const WEEK = (minuten) => ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((dag, i) => ({ dag, kan: minuten[i] > 0, minuten: minuten[i] }));
const vandaagT = '2026-12-07'; // maandag
const tempos36 = tempos(36);

function controleerPlan(naam, plan, beschikbaarheid, opties = {}) {
  const alle = plan.weken.flatMap((w) => w.trainingen);
  const lopen = (w) => w.trainingen.filter((t) => t.type !== 'kracht');
  const km = (w) => lopen(w).reduce((s, t) => s + t.afstandKm, 0);

  // Alleen op beschikbare dagen, binnen de minuten (inclusief kracht op dezelfde dag)
  const perDag = {};
  for (const t of alle) perDag[t.datum] = (perDag[t.datum] ?? 0) + duurMin(t, tempos36);
  // (de wedstrijddag zelf ligt vast en telt niet mee)
  const teLang = Object.entries(perDag).filter(([d, m]) => {
    if (alle.some((t) => t.datum === d && t.type === 'wedstrijd')) return false;
    const b = beschikbaarheid[weekdagIndex(d)];
    return !b.kan || m > b.minuten;
  });
  test(`${naam}: alleen op beschikbare dagen en binnen de minuten`, teLang.length === 0, teLang.map(([d, m]) => `${d} ${m} min`).join(', '));

  // Nooit twee harde dagen achter elkaar
  const hard = alle.filter(isHard).map((t) => t.datum).sort();
  const opeenvolgend = hard.filter((d, i) => i > 0 && dagenTussen(hard[i - 1], d) < 2);
  test(`${naam}: nooit twee harde dagen achter elkaar`, opeenvolgend.length === 0, opeenvolgend.join(', '));

  // Kracht niet op of de dag vóór een sleuteltraining
  const sleutelDatums = new Set(alle.filter((t) => t.sleutel).map((t) => t.datum));
  const krachtFout = alle.filter((t) => t.type === 'kracht' && (sleutelDatums.has(t.datum) || sleutelDatums.has(plusDagen(t.datum, 1))));
  test(`${naam}: kracht niet op of vóór een sleuteltraining`, krachtFout.length === 0, krachtFout.map((t) => t.datum).join(', '));

  const gewoon = plan.weken.filter((w) => !w.trainingen.some((t) => t.type === 'wedstrijd') && w.trainingen.length);

  // Lange duurloop max 30% van de week, of max 40% als haar tijd het volume beperkt
  // (met 0,5 km afronding; minimaal 3 km)
  const langFout = gewoon.filter((w) => {
    const lang = w.trainingen.find((t) => t.type === 'lang');
    const grens = w.beperkt ? 0.4 : 0.3;
    return lang && lang.afstandKm > 3 && lang.afstandKm > km(w) * grens + 0.5;
  });
  test(`${naam}: lange duurloop max 30% (40% bij weinig tijd)`, langFout.length === 0,
    langFout.map((w) => `week ${w.nr}: ${w.trainingen.find((t) => t.type === 'lang').afstandKm} van ${km(w)} km`).join(', '));

  // Groei max 10% per week ten opzichte van de vorige gewone week
  let vorige = null;
  const groeiFout = [];
  for (const w of gewoon) {
    const licht = w.nr % 4 === 0 || w.fase === 'afbouwen';
    if (vorige != null && !licht && km(w) > vorige * 1.1 + 1) groeiFout.push(`week ${w.nr}: ${km(w)} na ${vorige}`);
    if (!licht) vorige = km(w);
  }
  test(`${naam}: weekvolume groeit max ±10%`, groeiFout.length === 0, groeiFout.join(', '));

  // 80/20: hooguit ±20% van de looptijd hard (alleen gewone weken)
  const hardFout = gewoon.filter((w) => {
    let totaal = 0, zwaar = 0;
    for (const t of lopen(w)) {
      for (const o of t.onderdelen) {
        const sec = o.min != null ? o.min * 60 : o.km * zoneTempo(o.zone, tempos36);
        totaal += sec;
        if (['drempel', 'interval', 'herhaling', 'test'].includes(o.zone)) zwaar += sec;
      }
    }
    return totaal && zwaar / totaal > 0.22;
  });
  test(`${naam}: ±80% rustig, 20% hard`, hardFout.length === 0, hardFout.map((w) => `week ${w.nr}`).join(', '));

  if (opties.plafond) {
    const max = Math.max(...gewoon.map(km));
    test(`${naam}: piek niet boven plafond ${opties.plafond} km`, max <= opties.plafond + 1, `piek ${max} km`);
  }
}

const beschikbaarheidA = WEEK([0, 75, 30, 60, 0, 150, 0]);
const profielHalve = { ervaring: 'regelmatig', kmPerWeek: 20, doel: { type: 'halve', afstandKm: 21.0975 }, wedstrijdDatum: plusDagen(vandaagT, 13 * 7 + 6), startMetTestloop: false };
const planHalve = maakPlan({ profiel: profielHalve, beschikbaarheid: beschikbaarheidA, tempos: tempos36, vandaag: vandaagT });
test('Halve: 14 weken, eindigt met de wedstrijd', planHalve.weken.length === 14 && planHalve.weken.at(-1).trainingen.some((t) => t.type === 'wedstrijd' && t.datum === profielHalve.wedstrijdDatum), `${planHalve.weken.length} weken`);
const FASE_VOLGORDE = ['basis', 'opbouw', 'specifiek', 'afbouwen'];
const faseIdx = planHalve.weken.map((w) => FASE_VOLGORDE.indexOf(w.fase));
test('Halve: fases basis → opbouw → specifiek → afbouwen',
  faseIdx.every((f, i) => i === 0 || f >= faseIdx[i - 1]) && FASE_VOLGORDE.every((_, f) => faseIdx.includes(f)),
  planHalve.weken.map((w) => w.fase).join(' '));
test('Halve: elke 4e week lichter', [3, 7, 11].every((i) => planHalve.weken[i].doelKm < planHalve.weken[i - 1].doelKm), [3, 7, 11].map((i) => `${planHalve.weken[i - 1].doelKm}→${planHalve.weken[i].doelKm}`).join(', '));
controleerPlan('Halve', planHalve, beschikbaarheidA, { plafond: 50 });

const beschikbaarheidB = WEEK([45, 0, 60, 0, 45, 0, 240]);
const profielMarathon = { ervaring: 'ervaren', kmPerWeek: 40, doel: { type: 'marathon', afstandKm: 42.195 }, wedstrijdDatum: plusDagen(vandaagT, 19 * 7 + 6), startMetTestloop: false };
const planMarathon = maakPlan({ profiel: profielMarathon, beschikbaarheid: beschikbaarheidB, tempos: tempos36, vandaag: vandaagT });
const langsteMarathon = Math.max(...planMarathon.weken.flatMap((w) => w.trainingen).filter((t) => t.type === 'lang').map((t) => duurMin(t, tempos36)));
test('Marathon: lange duurloop max 2,5 uur', langsteMarathon <= 151, `langste ${langsteMarathon} min`);
controleerPlan('Marathon', planMarathon, beschikbaarheidB, { plafond: 65 });

const profielKrap = { ervaring: 'regelmatig', kmPerWeek: 15, doel: { type: '5k', afstandKm: 5 }, wedstrijdDatum: plusDagen(vandaagT, 2 * 7 + 5), startMetTestloop: true };
const planKrap = maakPlan({ profiel: profielKrap, beschikbaarheid: beschikbaarheidA, tempos: null, vandaag: vandaagT });
test('Krap 5 km-plan: waarschuwing, geen basisfase', planKrap.krap && !planKrap.weken.some((w) => w.fase === 'basis') && !!planKrap.waarschuwing, planKrap.waarschuwing ?? '');
test('Zonder recente tijd: eerste sleuteltraining is een testloop', planKrap.weken.flatMap((w) => w.trainingen).find((t) => t.sleutel)?.type === 'test', '');

const profielStr = { ervaring: 'beginner', kmPerWeek: 0, doel: { type: 'str', afstandKm: null }, wedstrijdDatum: null };
const planStr = maakPlan({ profiel: profielStr, beschikbaarheid: WEEK([30, 0, 40, 0, 30, 45, 0]), vandaag: vandaagT });
const strLopen = (w) => w.trainingen.filter((t) => t.type === 'loopwandel');
test('Start to Run: 10 weken, 3x per week', planStr.weken.length === 10 && planStr.weken.every((w) => strLopen(w).length === 3), planStr.weken.map((w) => strLopen(w).length).join(','));
test('Start to Run: week 10 is 30 minuten aaneen', strLopen(planStr.weken[9])[0].titel === '30 minuten lopen', strLopen(planStr.weken[9])[0].titel);

// Herberekenen houdt voltooide en vastgezette trainingen vast
const metStatus = JSON.parse(JSON.stringify(planHalve));
const eerste = metStatus.weken[0].trainingen[0];
eerste.status = 'gedaan';
const vast = metStatus.weken[2].trainingen.find((t) => t.type === 'lang');
vast.vast = true;
const vastDatum = plusDagen(vast.datum, -1);
vast.datum = vastDatum;
const later = plusDagen(vandaagT, 7);
const herberekend = herbereken(metStatus, { profiel: { ...profielHalve, kmPerWeek: 25 }, beschikbaarheid: beschikbaarheidA, tempos: tempos36, vandaag: later });
const alleNa = herberekend.weken.flatMap((w) => w.trainingen);
test('Herberekenen: voltooide training blijft staan', alleNa.some((t) => t.id === eerste.id && t.status === 'gedaan'), '');
test('Herberekenen: vastgezette training blijft op haar dag', alleNa.some((t) => t.id === vast.id && t.datum === vastDatum), '');
test('Herberekenen: geen tweede lange duurloop in die week', herberekend.weken[2].trainingen.filter((t) => t.type === 'lang').length === 1, '');

// Scenario: dinsdag tempoloop gedaan, woensdag meer tijd, tempoloop in week 3 vastgezet op zaterdag
{
  const plan = JSON.parse(JSON.stringify(planHalve));
  const w6 = plan.weken[5];
  const dinsdag = w6.trainingen.find((t) => t.datum === plusDagen(w6.start, 1));
  test('Scenario: dinsdag in week 6 is een tempoloop', dinsdag?.type === 'drempel', dinsdag?.type);
  dinsdag.status = 'gedaan';
  const w3 = plan.weken[6];
  const lang3 = w3.trainingen.find((t) => t.type === 'lang');
  const kwal3 = w3.trainingen.find((t) => t.type === 'drempel');
  lang3.datum = kwal3.datum; kwal3.datum = plusDagen(w3.start, 5); kwal3.vast = true;
  const meerTijd = beschikbaarheidA.map((d) => (d.dag === 'wo' ? { ...d, minuten: 90 } : d));
  const woensdag = plusDagen(w6.start, 2);
  const na = herbereken(plan, { profiel: profielHalve, beschikbaarheid: meerTijd, tempos: tempos36, vandaag: woensdag });
  const alle = na.weken.flatMap((w) => w.trainingen);
  const hard = alle.filter(isHard).map((t) => t.datum).sort();
  const buren = hard.filter((d, i) => i > 0 && dagenTussen(hard[i - 1], d) < 2);
  test('Herberekenen: geen harde dagen achter elkaar na wijziging', buren.length === 0, buren.join(', '));
  const zonderLang = na.weken.filter((w) => !w.trainingen.some((t) => t.type === 'wedstrijd') && !w.trainingen.some((t) => t.type === 'lang'));
  test('Herberekenen: elke week houdt een lange duurloop', zonderLang.length === 0, zonderLang.map((w) => `week ${w.nr}`).join(', '));
  test('Herberekenen: vastgezette training staat nog op zaterdag', alle.some((t) => t.id === kwal3.id && t.datum === kwal3.datum), '');
}

// Lichter en zwaarder veranderen elke aanpasbare training, in elke variant
const voorbeelden = [
  { type: 'rustig', basisKm: 6 }, { type: 'versnellingen', basisKm: 6 }, { type: 'lang', basisKm: 12 },
  { type: 'drempel', basisKm: 3, variant: 0 }, { type: 'drempel', basisKm: 3, variant: 1 }, { type: 'drempel', basisKm: 3, variant: 2 },
  { type: 'interval', basisKm: 3, variant: 0 }, { type: 'interval', basisKm: 3, variant: 1 }, { type: 'interval', basisKm: 3, variant: 2 },
  { type: 'loopwandel', schema: [5, 3, 1.5] },
];
const omvangVan = (t) => t.afstandKm || duurMin(t, tempos36);
const nietAangepast = voorbeelden.filter((v) => {
  const [l, n, z] = [-1, 0, 1].map((stap) => omvangVan(bouwTraining({ ...v, aanpassing: stap })));
  return !(l < n && n < z);
}).map((v) => `${v.type}${v.variant != null ? ` variant ${v.variant}` : ''}`);
test('Lichter < normaal < zwaarder voor elk type', nietAangepast.length === 0, nietAangepast.join(', '));

// ---------- Score (SPEC 5.5) ----------
{
  const tp = tempos36; // drempel ±5:32, rustig ±6:23–6:53
  const niveau = { tempos: tp, voorspellingSec: null };
  const tempoloop = bouwTraining({ type: 'drempel', basisKm: 4, variant: 0 }); // 2 + 4 + 2 km
  const r = Math.round((tp.rustig[0] + tp.rustig[1]) / 2);
  const d = Math.round(tp.drempel);
  const loopje = (splits) => ({ afstandKm: splits.length, duurSec: splits.reduce((a, b) => a + b, 0), splits });

  const perfect = berekenScore(tempoloop, loopje([r, r, d, d, d, d, r, r]), niveau);
  test('Score: tempoloop precies volgens plan ≥ 95', perfect.score >= 95, `${perfect.score} · ${perfect.uitleg}`);

  const teSnel = berekenScore(tempoloop, loopje([r, r, d - 20, d - 20, d - 20, d - 20, r, r]), niveau);
  test('Score: tempoblok 20 s te snel geeft lage score en uitleg "te snel"', teSnel.score < 50 && teSnel.uitleg.includes('te snel'), `${teSnel.score} · ${teSnel.uitleg}`);

  const inlopenSnel = berekenScore(tempoloop, loopje([r - 40, r - 40, d, d, d, d, r, r]), niveau);
  test('Score: te snel inlopen kost minder dan te snel tempoblok', inlopenSnel.score > teSnel.score && inlopenSnel.uitleg.includes('inlopen'), `${inlopenSnel.score} · ${inlopenSnel.uitleg}`);

  const kort = berekenScore(tempoloop, loopje([r, r, d, d, d, d]), niveau);
  test('Score: 6 van 8 km kost punten en wordt genoemd', kort.score < perfect.score && kort.uitleg.includes('6 van 8 km'), `${kort.score} · ${kort.uitleg}`);

  const zonderSplits = berekenScore(tempoloop, { afstandKm: 8, duurSec: 4 * r + 4 * d, splits: [] }, niveau);
  test('Score: zonder tijden per km wordt het gemiddelde beoordeeld', zonderSplits.score >= 90 && zonderSplits.uitleg.includes('gemiddelde'), `${zonderSplits.score} · ${zonderSplits.uitleg}`);

  const interval = bouwTraining({ type: 'interval', basisKm: 4, variant: 0 }); // 5×800 m + dribbel
  const blok = interval.onderdelen[1];
  const verwacht = ((blok.km - blok.herstelKm) * tp.interval + blok.herstelKm * r) / blok.km;
  const kmsBlok = Math.round(blok.km);
  const intervalScore = berekenScore(interval, loopje([r, r, ...Array(kmsBlok).fill(Math.round(verwacht)), r, r]), niveau);
  test('Score: intervallen op het verwachte gemiddelde ≥ 95', intervalScore.score >= 95, `${intervalScore.score} · ${intervalScore.uitleg}`);

  const testloop = bouwTraining({ type: 'test' }); // 2 + 5 + 1,5 km
  const gelijk = berekenScore(testloop, loopje([r, r, 320, 318, 322, 319, 321, r]), niveau);
  const ongelijk = berekenScore(testloop, loopje([r, r, 290, 300, 320, 335, 345, r]), niveau);
  test('Score: gelijkmatige testloop scoort hoger dan ongelijkmatige', gelijk.score > ongelijk.score && gelijk.score >= 95, `${gelijk.score} vs ${ongelijk.score} · ${ongelijk.uitleg}`);

  const wedstrijd = bouwTraining({ type: 'wedstrijd', basisKm: 10, titel: '10 km' });
  const snel = berekenScore(wedstrijd, { afstandKm: 10, duurSec: 3000, splits: [] }, { tempos: tp, voorspellingSec: 3100 });
  const traag = berekenScore(wedstrijd, { afstandKm: 10, duurSec: 3200, splits: [] }, { tempos: tp, voorspellingSec: 3100 });
  test('Score: wedstrijd sneller dan voorspeld = 100, langzamer lager', snel.score === 100 && traag.score < 100, `${snel.score} / ${traag.score}`);

  test('Score: loopje zonder geplande training krijgt geen score', berekenScore(null, loopje([r, r, r]), niveau) === null, '');

  const verdeling = verdeelSplits(tempoloop.onderdelen, Array(8).fill(300));
  test('Score: km-tijden verdeeld over in/tempo/uit', verdeling.join('') === '00111122', verdeling.join(''));
}

// ---------- Bijsturen (SPEC 5.3 en 5.4) ----------
{
  const plan = JSON.parse(JSON.stringify(planHalve));
  const w6 = plan.weken[5];
  const tempoW6 = w6.trainingen.find((t) => t.type === 'drempel'); // dinsdag
  // Dinsdag gemist, het is woensdag: inhalen kan op woensdag (rustige loop wijkt) of donderdag,
  // maar niet als de lange duurloop op zaterdag daardoor binnen 48 uur valt
  const woensdag = plusDagen(w6.start, 2);
  const gemist = gemisteSleuteltrainingen(plan, woensdag);
  test('Bijsturen: gemiste tempoloop wordt gevonden', gemist.some((t) => t.id === tempoW6.id), gemist.map((t) => t.type).join(','));
  test('Bijsturen: geen dag met genoeg minuten → vervalt', vindInhaaldag(plan, tempoW6, beschikbaarheidA, woensdag, tempos36) === null, '');
  const woensdagRuim = beschikbaarheidA.map((d) => (d.dag === 'wo' ? { ...d, minuten: 90 } : d));
  const naar = vindInhaaldag(plan, tempoW6, woensdagRuim, woensdag, tempos36);
  const langW6 = w6.trainingen.find((t) => t.type === 'lang').datum;
  test('Bijsturen: inhaaldag binnen 3 dagen en 48 uur voor de lange duurloop',
    naar && naar >= woensdag && dagenTussen(tempoW6.datum, naar) <= 3 && dagenTussen(naar, langW6) >= 2, `naar ${naar}, lang ${langW6}`);
  const zaterdag = plusDagen(w6.start, 5);
  test('Bijsturen: te laat (zaterdag) = vervalt', vindInhaaldag(plan, tempoW6, beschikbaarheidA, zaterdag, tempos36) === null, '');
  const inPauze = gemisteSleuteltrainingen(plan, woensdag, [{ van: tempoW6.datum, tot: null }]);
  test('Bijsturen: training tijdens ziekmelding telt niet als gemist', !inPauze.some((t) => t.id === tempoW6.id), '');

  // Te zwaar
  const l = (id, datum, type) => ({ id, datum, type });
  const lopen = [l('a', '2026-12-01', 'drempel'), l('b', '2026-12-03', 'rustig'), l('c', '2026-12-05', 'lang')];
  const fb = (z) => [{ loopjeId: 'a', zwaarte: z[0] }, { loopjeId: 'b', zwaarte: z[1] }, { loopjeId: 'c', zwaarte: z[2] }];
  test('Te zwaar: twee keer achter elkaar 2+ zwaarder → voorstel', !!teZwaarVoorstel(lopen, fb([6, 5, 6])), '');
  test('Te zwaar: één keer → geen voorstel', !teZwaarVoorstel(lopen, fb([6, 5, 5])), '');
  test('Te zwaar: na afhandelen pas weer bij twee nieuwe', !teZwaarVoorstel(lopen, fb([6, 5, 6]), '2026-12-05'), '');

  // Opbouw na pauze
  const o = (d) => opbouwNaPauze(d).factoren.join('/') + (opbouwNaPauze(d).test ? '+test' : '');
  test('Opbouw na pauze: 2, 5, 10, 21 dagen', [o(2), o(5), o(10), o(21)].join(' | ') === ' | 0.75 | 0.5/0.75 | 0.5/0.75/1+test', [o(2), o(5), o(10), o(21)].join(' | '));

  // Aanpassingen blijven gelden na herberekenen
  const p2 = JSON.parse(JSON.stringify(planHalve));
  const van = plusDagen(vandaagT, 7), tot = plusDagen(vandaagT, 13);
  const voor = p2.weken[1].trainingen.filter((t) => t.type !== 'kracht').reduce((s, t) => s + t.afstandKm, 0);
  pasAanpassingenToe(p2, [{ soort: 'opbouw', van, tot, schaal: 0.5, reden: 'test' }], vandaagT);
  const na = p2.weken[1].trainingen.filter((t) => t.type !== 'kracht').reduce((s, t) => s + t.afstandKm, 0);
  test('Opbouw 50%: week ongeveer gehalveerd', na < voor * 0.65 && na > voor * 0.35, `${voor} → ${na} km`);
  const testDag = p2.weken[2].trainingen.find((t) => t.type === 'versnellingen' || t.type === 'drempel').datum;
  pasAanpassingenToe(p2, [{ soort: 'test', datum: testDag, reden: 'zelf ingepland' }], vandaagT);
  test('Zelf ingeplande testloop vervangt de training op die dag', p2.weken[2].trainingen.filter((t) => t.datum === testDag && t.type !== 'kracht').map((t) => t.type).join() === 'test', '');

  // Testloop elke ±8 weken in een lichte week, niet bij het afbouwen
  const metTest = maakPlan({ profiel: profielHalve, beschikbaarheid: beschikbaarheidA, tempos: tempos36, vandaag: vandaagT, laatsteTestDatum: plusDagen(vandaagT, -7) });
  const testWeken = metTest.weken.filter((w) => w.trainingen.some((t) => t.type === 'test'));
  test('Testloop: ±8 weken na de vorige, in een lichte week, niet bij afbouwen',
    testWeken.length >= 1 && testWeken.every((w) => w.nr % 4 === 0 && w.fase !== 'afbouwen')
    && dagenTussen(plusDagen(vandaagT, -7), testWeken[0].start) >= 42 && dagenTussen(plusDagen(vandaagT, -7), testWeken[0].start) <= 70,
    testWeken.map((w) => `week ${w.nr}`).join(', '));
  controleerPlan('Halve met testlopen', metTest, beschikbaarheidA, { plafond: 50 });
}

export { resultaten };

// Uitvoer in Node
if (typeof window === 'undefined') {
  for (const r of resultaten) console.log(`${r.ok ? 'OK  ' : 'FOUT'} ${r.naam}  ${r.detail}`);
  const fout = resultaten.filter((r) => !r.ok).length;
  console.log(fout ? `${fout} test(s) mislukt` : 'Alle tests geslaagd');
  if (fout) process.exitCode = 1;
}
