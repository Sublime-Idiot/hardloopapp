// Databronlaag voor loopjes. Schermen lezen loopjes alleen via deze module,
// nooit rechtstreeks uit een bron. Een latere Garmin-bron voegt hier alleen loopjes toe.
//
// Vaste vorm van een loopje:
// {
//   id, datum: 'JJJJ-MM-DD', type: 'rustig' | 'tempo' | 'interval' | 'lang' | 'test' | 'wedstrijd',
//   afstandKm: number, duurSec: number,
//   splits: [sec per km, ...] (mag leeg),
//   route: null, hartslag: null | { gem, max },
//   trainingEffect: null | { aeroob, anaeroob } (Garmin),
//   bron: 'voorbeeld' | 'handmatig' | 'garmin', garminId (alleen bij Garmin),
//   trainingId: id van de geplande training (optioneel)
// }
import { haal, zet } from './store.js';

export const BRONNEN = ['voorbeeld', 'handmatig', 'garmin'];

function normaliseer(l) {
  if (!BRONNEN.includes(l.bron)) throw new Error(`Onbekende bron: ${l.bron}`);
  return {
    id: l.id ?? `l-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    datum: l.datum,
    type: l.type ?? 'rustig',
    afstandKm: Number(l.afstandKm),
    duurSec: Math.round(Number(l.duurSec)),
    splits: Array.isArray(l.splits) ? l.splits : [],
    route: l.route ?? null,
    hartslag: l.hartslag ?? null,
    trainingEffect: l.trainingEffect ?? null,
    bron: l.bron,
    garminId: l.garminId ?? null,
    trainingId: l.trainingId ?? null,
  };
}

export function alleLoopjes() {
  return [...haal('loopjes')].sort((a, b) => b.datum.localeCompare(a.datum));
}

export function loopjesTussen(van, tot) {
  return alleLoopjes().filter((l) => l.datum >= van && l.datum <= tot);
}

export function zoekLoopje(id) {
  return haal('loopjes').find((l) => l.id === id) ?? null;
}

// Alleen handmatige en voorbeeldloopjes; Garmin-loopjes komen later van de bron zelf
export function kanVerwijderen(l) {
  return l.bron === 'handmatig' || l.bron === 'voorbeeld';
}

export function verwijder(id) {
  const l = zoekLoopje(id);
  if (!l || !kanVerwijderen(l)) return false;
  zet('loopjes', haal('loopjes').filter((x) => x.id !== id));
  return true;
}

export function voegToe(loopjeOfLijst) {
  const nieuw = [].concat(loopjeOfLijst).map(normaliseer);
  zet('loopjes', [...haal('loopjes'), ...nieuw]);
  return nieuw;
}

// Bestaand loopje bijwerken (bijv. een zelf ingevoerd loopje aanvullen met Garmin-gegevens)
export function werkBij(id, velden) {
  let bijgewerkt = null;
  zet('loopjes', haal('loopjes').map((l) => (l.id === id ? (bijgewerkt = normaliseer({ ...l, ...velden, id })) : l)));
  return bijgewerkt;
}
