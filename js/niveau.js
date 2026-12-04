// Huidig niveau: VDOT uit de meest recente prestatie (testloop, wedstrijd of
// opgegeven prestatie), met de tempo's en de voorspelde finishtijd voor het doel.
import { haal } from './store.js';
import { vdotUit, voorspel, tempos } from './vdot.js';
import { doelInfo } from './doelen.js';
import { vandaag, dagenTussen } from './datum.js';

// Ouder dan dit: alleen een voorlopige schatting, eerste sleuteltraining wordt een testloop
export const MAX_LEEFTIJD_DAGEN = 56; // 8 weken

export function laatstePrestatie() {
  const lijst = haal('testen') ?? [];
  return [...lijst].sort((a, b) => b.datum.localeCompare(a.datum))[0] ?? null;
}

export function niveauUit(prestatie, profiel) {
  if (!prestatie) return null;
  const vdot = vdotUit(prestatie.afstandKm * 1000, prestatie.duurSec);
  const doel = doelInfo(profiel);
  return {
    vdot,
    tempos: tempos(vdot),
    prestatie,
    voorlopig: dagenTussen(prestatie.datum, vandaag()) > MAX_LEEFTIJD_DAGEN,
    doel,
    voorspellingSec: doel?.afstandKm ? voorspel(vdot, doel.afstandKm * 1000) : null,
  };
}

export function huidigNiveau() {
  return niveauUit(laatstePrestatie(), haal('profiel'));
}

// Niveau zoals het gold op een datum (voor de score van een oud loopje)
export function niveauOp(datum) {
  const lijst = (haal('testen') ?? []).filter((t) => t.datum <= datum);
  const prestatie = lijst.sort((a, b) => b.datum.localeCompare(a.datum))[0] ?? null;
  return niveauUit(prestatie, haal('profiel'));
}
