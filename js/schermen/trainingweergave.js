// Gedeelde weergave van een training (Vandaag, Plan, trainingsdetails).
import { duurMin } from '../plan.js';
import { voorspellingVoor } from '../vdot.js';
import { tempo, tijd, km, tempoBereik } from '../opmaak.js';

// "doel 1:55:00 · nog ambitieus" onder de voorspelling (alleen met doeltijd)
export function doelRegel(n) {
  if (!n?.doeltijdSec) return '';
  return `<p class="tegel-sub">doel ${tijd(n.doeltijdSec)}${n.doelAmbitieus ? ' · nog ambitieus' : ''}</p>`;
}

// Lange woorden mogen afbreken in de grote kop (zoals "Tempo-loop" in het design)
export function afbreekbaar(titel) {
  return titel.replace(/(\S)(loop|training|marathon|blokken)\b/gi, '$1­$2');
}

export const UITLEG = {
  rustig: 'Rustig tempo: je kunt nog praten. Bouwt je basis op.',
  versnellingen: 'Rustige loop. Aan het eind 6–8 keer 20 seconden vlot versnellen, met ruim herstel ertussen. Houdt je benen soepel.',
  lang: 'Je langste loop van de week, in rustig tempo. Bouwt je uithoudingsvermogen op. Staat er een stuk op doeltempo in, loop dat aan het eind.',
  drempel: 'Comfortabel zwaar: je kunt nog een paar woorden zeggen. Verhoogt het tempo dat je lang kunt volhouden.',
  interval: 'Snelle blokken met een dribbelpauze (half zo lang als het blok). Verbetert je zuurstofopname.',
  doelblokken: 'Blokken op je doeltempo met een dribbelpauze (half zo lang als het blok). Zo went je lichaam aan het tempo van je wedstrijd.',
  test: 'Na het inlopen 5 km zo hard als verantwoord gaat. De uitkomst werkt je tempo\'s en voorspelling bij.',
  wedstrijd: 'Wedstrijddag. Start rustig en houd je tempo vast.',
  kracht: '±20 minuten oefeningen voor romp, heupen en benen. Tik voor de oefeningen.',
  loopwandel: 'Wissel hardlopen en wandelen af. Loop zo rustig dat je kunt praten.',
};

export const FASENAMEN = { basis: 'Basis', opbouw: 'Opbouw', specifiek: 'Specifiek', afbouwen: 'Afbouwen' };

// "Opbouw", of bij Start to Run het schema van die week ("8× 1 min lopen")
export const weekLabel = (w) => w.omschrijving ?? FASENAMEN[w.fase] ?? '';

// Uitleg onder een training; het tussendoel als training heeft een eigen tekst
export const uitlegVan = (t) => (t.tussendoel && t.type === 'lang'
  ? 'Je tussendoel, als training: loop hem in je rustige tempo. Zo went je lichaam aan de afstand en herstel je snel genoeg om door te bouwen.'
  : UITLEG[t.type] ?? '');

const ROZE_ZONES = new Set(['drempel', 'interval', 'herhaling', 'test', 'wedstrijd', 'loopwandel', 'doel']);

// Tempotekst voor een onderdeel, met het huidige niveau
function tempoTekst(o, niveau, t) {
  const tp = niveau?.tempos;
  switch (o.zone) {
    case 'rustig': return tp ? tempoBereik(tp.rustig[1], tp.rustig[0]) : 'praattempo';
    case 'drempel': return tp ? `${tempo(tp.drempel)} /km` : 'comfortabel zwaar';
    case 'interval': return tp ? `${tempo(tp.interval)} /km` : 'snel, gecontroleerd';
    case 'herhaling': return 'vlot';
    case 'doel': return tp?.doel ? `${tempo(tp.doel)} /km` : 'doeltempo';
    case 'test': return 'alles geven';
    case 'wedstrijd': return voorspellingVoor(t, niveau) && t.afstandKm ? `${tempo(voorspellingVoor(t, niveau) / t.afstandKm)} /km` : 'wedstrijdtempo';
    case 'wandel': return `${km(o.min)} min`;
    case 'loopwandel': return `${km(o.min)} min, praattempo`;
    default: return '';
  }
}

export function duur(t, niveau) {
  return duurMin(t, niveau?.tempos ?? null, t.type === 'wedstrijd' ? voorspellingVoor(t, niveau) : null);
}

// "8 km · ± 49 min" (HTML)
export function maatHtml(t, niveau) {
  if (t.type === 'kracht' || !t.afstandKm) return `± ${duur(t, niveau)} min`;
  return `${km(t.afstandKm)} km <span>· ± ${duur(t, niveau)} min</span>`;
}

export function maatTekst(t, niveau) {
  if (t.type === 'kracht' || !t.afstandKm) return `± ${duur(t, niveau)} min`;
  return `${km(t.afstandKm)} km · ± ${duur(t, niveau)} min`;
}

export function blokkenHtml(t, niveau) {
  if (!t.onderdelen.length) return `<p class="toelichting">${UITLEG.kracht}</p>`;
  const echt = (o) => o.km ?? o.min;
  const totaal = t.onderdelen.reduce((s, o) => s + echt(o), 0);
  const maat = (o) => Math.max(echt(o), totaal * 0.22); // korte onderdelen houden leesbare breedte
  const balk = t.onderdelen.map((o) => `<div class="${ROZE_ZONES.has(o.zone) ? 'k-tempo' : 'k-rustig'}" style="flex:${maat(o)}"></div>`).join('');
  const tekst = t.onderdelen.map((o) => {
    const hoeveel = o.km != null ? `${km(o.km)} km ` : '';
    const label = o.km != null && o.label === 'rustig' ? 'rustig' : o.label;
    return `<div style="flex:${maat(o)}">${hoeveel}${label}<br><b class="${ROZE_ZONES.has(o.zone) ? 'roze' : ''}">${tempoTekst(o, niveau, t)}</b></div>`;
  }).join('');
  return `<div class="blokken"><div class="balk">${balk}</div><div class="tekst">${tekst}</div></div>`;
}
