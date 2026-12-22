// Garmin-koppeling: haalt loopjes en andere trainingen (zoals een dansles) op via de persoonlijke
// Garmin API. Garmin staat geen verzoeken vanuit een webpagina toe, daarom gaat alles via een
// eigen Cloudflare Worker (zie garmin/worker.js) die niets bewaart.
//
// Keuzes (dec 2026, met akkoord van Kaz):
// - De sleutel staat alleen op deze telefoon (store.js: geheim), nooit in een back-up.
// - Ophalen bij het openen van de app (hooguit eens per 15 min) en met de knop "Nu ophalen".
// - Vanaf de start van het huidige plan; daarna vanaf 3 dagen voor de vorige keer.
// - Een loopje hoort bij de open training van die dag; een zelf ingevoerd loopje van dezelfde dag
//   en ongeveer dezelfde afstand wordt aangevuld in plaats van dubbel toegevoegd.
// - Dans, fietsen, zwemmen e.d. worden een andere training en vervangen alleen een rustige loop.
// - Hartslag en Training Effect worden alleen getoond; schema en score reageren er niet op.
// - Tijden per km komen uit het horlogebestand (FIT); Garmin levert ze niet los.
import { haal, zet, haalGeheim, zetGeheim } from './store.js';
import { alleLoopjes, voegToe, werkBij } from './loopjes.js';
import { alleActiviteiten, voegActiviteitToe, werkActiviteitBij } from './activiteiten.js';
import { openTrainingenOp, koppelLoopje, rustigeLopenOp, koppelActiviteit, voegMeldingToe } from './planbeheer.js';
import { registreerUitslag, uitslagTekst } from './uitslagen.js';
import { verdeelSplits } from './score.js';
import { kmTijdenUitBestand } from './fit.js';
import * as datum from './datum.js';

export const WORKER = 'https://garmin-hardloopapp.fluwelen-orka-44.workers.dev';
export const GARMIN = { minTussenMin: 15, terugDagen: 3, waarschuwDagen: 21, maxActiviteiten: 500 };

export class GarminFout extends Error {
  // soort: 'sleutel' (verlopen of onjuist), 'netwerk' (geen verbinding), 'garmin' (iets anders)
  constructor(soort, tekst) { super(tekst); this.soort = soort; }
}

export const isGekoppeld = () => !!haal('garmin') && !!haalGeheim('garminSleutel');
export const garminStatus = () => haal('garmin');
const bewaarStatus = (velden) => zet('garmin', { ...(haal('garmin') ?? {}), ...velden });

// "ApiKey abc…" of met spaties eromheen geplakt: alleen de sleutel zelf
export function schoonSleutel(tekst) {
  return String(tekst ?? '').trim().replace(/^ApiKey\s+/i, '').replace(/\s+/g, '');
}

async function vraag(pad, opties = {}) {
  try {
    return await fetch(WORKER + pad, opties);
  } catch {
    throw new GarminFout('netwerk', 'Garmin is nu niet bereikbaar. Heb je internet?');
  }
}

async function token() {
  const t = haalGeheim('garminToken');
  if (t && t.tot - Date.now() > 60 * 60 * 1000) return t.waarde;
  const sleutel = haalGeheim('garminSleutel');
  if (!sleutel) throw new GarminFout('sleutel', 'Er is geen Garmin-sleutel ingevuld.');
  const r = await vraag('/personalapitoken-service/personal-api/personal-api-key/token', {
    method: 'POST', headers: { Authorization: `ApiKey ${sleutel}` },
  });
  if ([400, 401, 403].includes(r.status)) throw new GarminFout('sleutel', 'Garmin herkent de sleutel niet (meer). Misschien is hij verlopen.');
  if (!r.ok) throw new GarminFout('garmin', `Garmin gaf een fout (${r.status}).`);
  const waarde = (await r.text()).trim();
  let tot = Date.now() + 12 * 60 * 60 * 1000;
  try { tot = JSON.parse(atob(waarde.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { /* standaard 12 uur */ }
  zetGeheim('garminToken', { waarde, tot });
  return waarde;
}

async function haalJson(pad) {
  const r = await vraag(pad, { headers: { Authorization: `Bearer ${await token()}`, Accept: 'application/json' } });
  if (r.status === 401) { zetGeheim('garminToken', null); throw new GarminFout('sleutel', 'Garmin weigerde de toegang. Misschien is de sleutel verlopen.'); }
  if (!r.ok) throw new GarminFout('garmin', `Garmin gaf een fout (${r.status}).`);
  return r.json();
}

// Koppelen: controleert de sleutel meteen bij Garmin
export async function koppel(sleutelTekst, geldigTot) {
  const sleutel = schoonSleutel(sleutelTekst);
  if (sleutel.length < 10) throw new GarminFout('sleutel', 'Dit lijkt geen Garmin-sleutel. Kopieer de hele sleutel uit Garmin Connect.');
  zetGeheim('garminSleutel', sleutel);
  zetGeheim('garminToken', null);
  try {
    await token();
  } catch (e) {
    zetGeheim('garminSleutel', null);
    throw e;
  }
  const oud = haal('garmin') ?? {};
  zet('garmin', { opgehaald: oud.opgehaald ?? [], laatsteOphaal: oud.laatsteOphaal ?? null, sinds: datum.vandaag(), geldigTot, fout: null, verloopGemeld: false });
}

export function ontkoppel() {
  zetGeheim('garminSleutel', null);
  zetGeheim('garminToken', null);
  zet('garmin', null);
}

// Alleen de sleutel vergeten (om een nieuwe in te vullen); wat al is opgehaald blijft bekend
export function vergeetSleutel() {
  zetGeheim('garminSleutel', null);
  zetGeheim('garminToken', null);
}

// Bijna of al verlopen? Melding op Vandaag (één keer)
export function controleerVerloop(vandaag = datum.vandaag()) {
  const g = haal('garmin');
  if (!g?.geldigTot || g.verloopGemeld) return;
  if (datum.dagenTussen(vandaag, g.geldigTot) <= GARMIN.waarschuwDagen) {
    voegMeldingToe(`Je Garmin-sleutel verloopt op ${datum.kort(g.geldigTot)} ${g.geldigTot.slice(0, 4)}. Maak dan in Garmin Connect een nieuwe en vul die in bij Profiel.`);
    bewaarStatus({ verloopGemeld: true });
  }
}

const isLoop = (typeKey) => /run/.test(typeKey);
export function andereSoort(typeKey) {
  if (/danc/.test(typeKey)) return 'dans';
  if (/cycl|bik|spin/.test(typeKey)) return 'fietsen';
  if (/swim/.test(typeKey)) return 'zwemmen';
  if (/cardio|hiit|elliptical|aerobic|stair|rowing|fitness_equipment/.test(typeKey)) return 'anders';
  return null; // wandelen, kracht e.d. komen niet binnen
}

const dagVan = (a) => String(a.startTimeLocal ?? '').slice(0, 10);
const hartslagVan = (a) => (a.averageHR ? { gem: Math.round(a.averageHR), max: a.maxHR ? Math.round(a.maxHR) : null } : null);
const effectVan = (a) => (a.aerobicTrainingEffect != null
  ? { aeroob: Math.round(a.aerobicTrainingEffect * 10) / 10, anaeroob: Math.round((a.anaerobicTrainingEffect ?? 0) * 10) / 10 } : null);

async function kmTijden(activityId, afstandKm) {
  try {
    const r = await vraag(`/download-service/files/activity/${activityId}`, { headers: { Authorization: `Bearer ${await token()}`, Accept: '*/*' } });
    if (!r.ok) return [];
    const km = await kmTijdenUitBestand(await r.arrayBuffer());
    // Alleen gebruiken als het aantal past bij de afstand (zoals bij handmatige invoer)
    return km.length >= Math.floor(afstandKm) - 1 && km.length <= Math.ceil(afstandKm) ? km : [];
  } catch {
    return []; // zonder tijden per km beoordeelt de app het gemiddelde
  }
}

// Zet een Garmin-loop om naar een loopje (pure functie, los te testen)
export function loopjeUitGarmin(a, splits) {
  return {
    datum: dagVan(a),
    afstandKm: Math.round((a.distance ?? 0) / 10) / 100,
    duurSec: Math.round(a.duration ?? a.movingDuration ?? 0),
    splits,
    hartslag: hartslagVan(a),
    trainingEffect: effectVan(a),
    bron: 'garmin',
    garminId: String(a.activityId),
  };
}

// Zelf ingevoerd loopje van dezelfde dag en ongeveer dezelfde afstand?
export function zoekDubbel(loopjes, nieuw) {
  return loopjes.find((l) => l.bron === 'handmatig' && !l.garminId && l.datum === nieuw.datum
    && Math.abs(l.afstandKm - nieuw.afstandKm) <= Math.max(0.5, nieuw.afstandKm * 0.1)) ?? null;
}

async function verwerkLoop(a) {
  const basis = loopjeUitGarmin(a, []);
  if (!basis.afstandKm || !basis.duurSec) return false;
  basis.splits = await kmTijden(a.activityId, basis.afstandKm);
  const dubbel = zoekDubbel(alleLoopjes(), basis);
  if (dubbel) {
    werkBij(dubbel.id, { ...basis, splits: basis.splits.length ? basis.splits : dubbel.splits });
    return true;
  }
  const training = openTrainingenOp(basis.datum)[0] ?? null;
  const [loopje] = voegToe({ ...basis, type: training?.type ?? 'rustig', trainingId: training?.id ?? null });
  if (!training) return true;
  koppelLoopje(training.id, loopje.id);
  // Testloop of wedstrijd: uitslag telt als prestatie, zoals bij handmatige invoer
  if (training.type === 'wedstrijd') {
    voegMeldingToe(uitslagTekst(registreerUitslag(loopje, { soort: 'wedstrijd', afstandKm: basis.afstandKm, duurSec: basis.duurSec }), 'wedstrijd'));
  } else if (training.type === 'test') {
    const zones = basis.splits.length ? verdeelSplits(training.onderdelen, basis.splits).map((i) => training.onderdelen[i]?.zone) : [];
    const deel = basis.splits.filter((_, k) => zones[k] === 'test');
    if (deel.length === 5) {
      voegMeldingToe(uitslagTekst(registreerUitslag(loopje, { soort: 'test', afstandKm: 5, duurSec: deel.reduce((x, y) => x + y, 0) }), 'test'));
    } else {
      voegMeldingToe('Je testloop is opgehaald uit Garmin, maar de tijd over de 5 km kon niet worden bepaald. Je tempo\'s zijn nog niet bijgewerkt.');
    }
  }
  return true;
}

function verwerkAnder(a, soort) {
  const nieuw = {
    datum: dagVan(a), soort, duurMin: Math.max(1, Math.round((a.duration ?? 0) / 60)),
    hartslag: hartslagVan(a), trainingEffect: effectVan(a), bron: 'garmin', garminId: String(a.activityId),
  };
  const dubbel = alleActiviteiten().find((x) => x.bron === 'handmatig' && !x.garminId && x.datum === nieuw.datum && x.soort === soort);
  if (dubbel) {
    werkActiviteitBij(dubbel.id, { hartslag: nieuw.hartslag, trainingEffect: nieuw.trainingEffect, garminId: nieuw.garminId });
    return;
  }
  const rustig = rustigeLopenOp(nieuw.datum)[0] ?? null;
  const act = voegActiviteitToe({ ...nieuw, zwaarte: null, trainingId: rustig?.id ?? null });
  if (rustig) koppelActiviteit(rustig.id, act.id);
}

// Haalt nieuwe activiteiten op. Geeft { loopjes, anders } terug, of null als het (nog) niet hoeft.
// Loopt er al een ophaalronde (bijv. app opnieuw geopend tijdens het ophalen), dan wacht deze daarop:
// twee rondes tegelijk zouden hetzelfde loopje dubbel toevoegen.
let bezig = null;
export function haalOp(opties) {
  bezig ??= haalOpNu(opties).finally(() => { bezig = null; });
  return bezig;
}

async function haalOpNu({ geforceerd = false } = {}) {
  if (!isGekoppeld()) return null;
  const g = haal('garmin');
  if (!geforceerd && g.laatsteOphaal && Date.now() - Date.parse(g.laatsteOphaal) < GARMIN.minTussenMin * 60 * 1000) return null;
  const vandaag = datum.vandaag();
  const plan = haal('plan');
  const vanaf = g.laatsteOphaal
    ? datum.plusDagen(g.laatsteOphaal.slice(0, 10), -GARMIN.terugDagen)
    : (plan?.start && plan.start <= vandaag ? plan.start : datum.plusDagen(vandaag, -28));

  try {
    const lijst = [];
    for (let start = 0; start < GARMIN.maxActiviteiten; start += 50) {
      const deel = await haalJson(`/activitylist-service/activities/search/activities?start=${start}&limit=50&startDate=${vanaf}&endDate=${vandaag}`);
      if (!Array.isArray(deel)) break;
      lijst.push(...deel);
      if (deel.length < 50) break;
    }
    const bekend = new Set([
      ...(g.opgehaald ?? []),
      ...alleLoopjes().map((l) => l.garminId), ...alleActiviteiten().map((a) => a.garminId),
    ].filter(Boolean));
    const uit = { loopjes: 0, anders: 0 };
    lijst.sort((x, y) => String(x.startTimeLocal).localeCompare(String(y.startTimeLocal)));
    for (const a of lijst) {
      const id = String(a.activityId);
      if (bekend.has(id) || !dagVan(a)) continue;
      const type = a.activityType?.typeKey ?? '';
      if (isLoop(type)) { if (await verwerkLoop(a)) uit.loopjes++; }
      else if (andereSoort(type)) { verwerkAnder(a, andereSoort(type)); uit.anders++; }
      bekend.add(id);
      bewaarStatus({ opgehaald: [...bekend] }); // tussentijds bewaren: niets dubbel bij een onderbreking
    }
    bewaarStatus({ laatsteOphaal: new Date().toISOString(), fout: null });
    return uit;
  } catch (e) {
    if (e instanceof GarminFout && e.soort === 'sleutel' && haal('garmin')?.fout !== 'sleutel') {
      voegMeldingToe('Garmin herkent je sleutel niet meer. Maak in Garmin Connect een nieuwe sleutel en vul die in bij Profiel. Zelf invoeren blijft gewoon werken.');
    }
    if (e instanceof GarminFout) bewaarStatus({ fout: e.soort });
    throw e;
  }
}

export function ophaalTekst(r) {
  if (!r) return '';
  const delen = [];
  if (r.loopjes) delen.push(`${r.loopjes} ${r.loopjes === 1 ? 'loopje' : 'loopjes'}`);
  if (r.anders) delen.push(`${r.anders} andere ${r.anders === 1 ? 'training' : 'trainingen'}`);
  return delen.length ? `${delen.join(' en ')} opgehaald uit Garmin` : 'Niets nieuws in Garmin';
}
