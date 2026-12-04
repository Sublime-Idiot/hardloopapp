// Lijst met persoonlijke looptempo's (gebruikt in onboarding, profiel en rekenhulpen).
import { tempo } from '../opmaak.js';

export function tempoLijstHtml(t) {
  const rij = (naam, uitleg, waarde, kleur = '') =>
    `<div><span>${naam}<br><small>${uitleg}</small></span><b class="${kleur}">${waarde}</b></div>`;
  return `
    <div class="tempolijst">
      ${rij('Rustig', 'duurlopen, in- en uitlopen', `${tempo(t.rustig[1])}–${tempo(t.rustig[0])}`, 'paars')}
      ${rij('Marathon', 'lange tempostukken', tempo(t.marathon))}
      ${rij('Drempel', 'tempoloop, ±20–40 min vol te houden', tempo(t.drempel), 'roze')}
      ${rij('Interval', 'blokken van 3–5 min', tempo(t.interval))}
      ${rij('Herhaling', 'korte snelle stukken, 200–400 m', tempo(t.herhaling))}
    </div>
    <p class="toelichting" style="font-size:13px">Tempo's in min:sec per km.</p>`;
}
