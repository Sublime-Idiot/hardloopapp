// Databronlaag voor andere trainingen dan hardlopen (zoals een dansles). Schermen lezen ze
// alleen via deze module. Een latere Garmin-bron voegt hier alleen activiteiten toe.
//
// Vaste vorm van een activiteit:
// {
//   id, datum: 'JJJJ-MM-DD', soort: 'dans' | 'fietsen' | 'zwemmen' | 'anders',
//   duurMin: number, zwaarte: 1–10 (null = nog niet ingevuld, bij Garmin),
//   hartslag: null | { gem, max }, trainingEffect: null | { aeroob, anaeroob },
//   bron: 'handmatig' | 'garmin', garminId (alleen bij Garmin),
//   trainingId: id van de rustige loop die hij vervangt (optioneel)
// }
//
// Keuze (dec 2026): een andere training vervangt alleen een rustige loop. Een sleuteltraining
// blijft open en wordt, zoals altijd, voorgesteld om in te halen.
import { haal, zet } from './store.js';

export const SOORTEN_ACTIVITEIT = [
  { id: 'dans', naam: 'Dansles' }, { id: 'fietsen', naam: 'Fietsen' },
  { id: 'zwemmen', naam: 'Zwemmen' }, { id: 'anders', naam: 'Anders' },
];
const BRONNEN = ['handmatig', 'garmin'];

// Welke geplande trainingen een andere training mag vervangen
export const VERVANGBAAR = new Set(['rustig']);

export function naamVanActiviteit(a) {
  return SOORTEN_ACTIVITEIT.find((s) => s.id === a.soort)?.naam ?? 'Andere training';
}

function normaliseer(a) {
  if (!BRONNEN.includes(a.bron)) throw new Error(`Onbekende bron: ${a.bron}`);
  return {
    id: a.id ?? `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    datum: a.datum,
    soort: SOORTEN_ACTIVITEIT.some((s) => s.id === a.soort) ? a.soort : 'anders',
    duurMin: Math.round(Number(a.duurMin)),
    zwaarte: a.zwaarte == null ? null : Math.min(10, Math.max(1, Math.round(Number(a.zwaarte) || 5))),
    hartslag: a.hartslag ?? null,
    trainingEffect: a.trainingEffect ?? null,
    bron: a.bron,
    garminId: a.garminId ?? null,
    trainingId: a.trainingId ?? null,
  };
}

export function alleActiviteiten() {
  return [...(haal('activiteiten') ?? [])].sort((a, b) => b.datum.localeCompare(a.datum));
}

export function zoekActiviteit(id) {
  return (haal('activiteiten') ?? []).find((a) => a.id === id) ?? null;
}

export function voegActiviteitToe(a) {
  const nieuw = normaliseer(a);
  zet('activiteiten', [...(haal('activiteiten') ?? []), nieuw]);
  return nieuw;
}

export function verwijderActiviteit(id) {
  const a = zoekActiviteit(id);
  if (!a || a.bron !== 'handmatig') return false;
  zet('activiteiten', (haal('activiteiten') ?? []).filter((x) => x.id !== id));
  return true;
}

export function werkActiviteitBij(id, velden) {
  let bijgewerkt = null;
  zet('activiteiten', (haal('activiteiten') ?? []).map((a) => (a.id === id ? (bijgewerkt = normaliseer({ ...a, ...velden, id })) : a)));
  return bijgewerkt;
}
