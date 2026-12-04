// Uitslagen van testlopen en wedstrijden: tellen als prestatie voor je niveau (SPEC 5.4),
// en records: beste tijd per afstand.
import { haal, zet } from './store.js';
import { huidigNiveau } from './niveau.js';
import { tempo, tijd } from './opmaak.js';

export const RECORD_AFSTANDEN = [
  { naam: '5 km', afstandKm: 5 }, { naam: '10 km', afstandKm: 10 },
  { naam: 'Halve marathon', afstandKm: 21.0975 }, { naam: 'Marathon', afstandKm: 42.195 },
];

// Bewaart de uitslag als prestatie en geeft het niveau van voor en na terug
export function registreerUitslag(loopje, { soort, afstandKm, duurSec }) {
  const voor = huidigNiveau();
  const testen = (haal('testen') ?? []).filter((t) => t.loopjeId !== loopje.id);
  testen.push({ datum: loopje.datum, afstandKm, duurSec, soort, bron: loopje.bron, loopjeId: loopje.id });
  zet('testen', testen);
  const profiel = haal('profiel');
  if (profiel?.startMetTestloop) zet('profiel', { ...profiel, startMetTestloop: false });
  return { voor, na: huidigNiveau() };
}

export function verwijderUitslag(loopjeId) {
  zet('testen', (haal('testen') ?? []).filter((t) => t.loopjeId !== loopjeId));
}

export function uitslagVan(loopjeId) {
  return (haal('testen') ?? []).find((t) => t.loopjeId === loopjeId) ?? null;
}

// "Nieuwe tempo's na je testloop: drempel 5:34 → 5:28, ..."
export function uitslagTekst({ voor, na }, soort) {
  const wat = soort === 'wedstrijd' ? 'je wedstrijd' : 'je testloop';
  if (!na) return '';
  if (!voor) return `Na ${wat} kent de app je tempo's: drempel ${tempo(na.tempos.drempel)} /km.`;
  if (voor.prestatie === na.prestatie || Math.round(voor.tempos.drempel) === Math.round(na.tempos.drempel)) {
    return `Uitslag van ${wat} bewaard. Je tempo's blijven gelijk.`;
  }
  const rustig = (n) => `${tempo(n.tempos.rustig[1])}–${tempo(n.tempos.rustig[0])}`;
  const voorspelling = voor.voorspellingSec && na.voorspellingSec
    ? ` Voorspelde ${(na.doel?.naam ?? 'tijd').toLowerCase()}: ${tijd(voor.voorspellingSec)} → ${tijd(na.voorspellingSec)}.` : '';
  return `Nieuwe tempo's na ${wat}: drempel ${tempo(voor.tempos.drempel)} → ${tempo(na.tempos.drempel)}, rustig ${rustig(voor)} → ${rustig(na)}.${voorspelling}`;
}

// Beste tijd per afstand uit records, testlopen en wedstrijden
export function besteTijden() {
  const bronnen = [
    ...(haal('records') ?? []).map((r) => ({ ...r, waar: 'record' })),
    ...(haal('testen') ?? []).map((t) => ({ ...t, waar: t.soort })),
  ];
  const zelfde = (a, b) => Math.abs(a - b) < 0.05;
  const lijst = [];
  for (const r of bronnen) {
    const bestaand = lijst.find((x) => zelfde(x.afstandKm, r.afstandKm));
    if (!bestaand) lijst.push(r);
    else if (r.duurSec < bestaand.duurSec) lijst[lijst.indexOf(bestaand)] = r;
  }
  return lijst.sort((a, b) => a.afstandKm - b.afstandKm);
}

export function voegRecordToe({ afstandKm, duurSec, datum }) {
  zet('records', [...(haal('records') ?? []), { id: `r${Date.now()}`, afstandKm, duurSec, datum, bron: 'handmatig' }]);
}

export function verwijderRecord(id) {
  zet('records', (haal('records') ?? []).filter((r) => r.id !== id));
}
