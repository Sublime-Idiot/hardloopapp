// Weekoverzicht: wat ze deze week deed en wat er nog komt (SPEC feature 5).
import { haal } from '../store.js';
import { loopjesTussen } from '../loopjes.js';
import { berekenScore } from '../score.js';
import { niveauOp, huidigNiveau } from '../niveau.js';
import { weekLabel, maatTekst } from './trainingweergave.js';
import { tempo, tijd, km } from '../opmaak.js';
import * as datum from '../datum.js';

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

export function toonWeek(el) {
  const plan = haal('plan');
  const vandaag = datum.vandaag();
  const week = plan?.weken.find((w) => vandaag >= w.start && vandaag <= datum.plusDagen(w.start, 6));
  if (!week) {
    el.innerHTML = `<a class="terug" href="#vandaag">${TERUG} Vandaag</a><p class="toelichting">Deze week valt buiten je plan.</p>`;
    return;
  }
  const niveau = huidigNiveau();
  const zondag = datum.plusDagen(week.start, 6);
  const loopjes = loopjesTussen(week.start, zondag);
  const trainingen = week.trainingen;
  const geplandKm = trainingen.filter((t) => t.type !== 'kracht' && t.status !== 'vervallen').reduce((s, t) => s + (t.afstandKm || 0), 0);
  const gelopenKm = loopjes.reduce((s, l) => s + l.afstandKm, 0);
  const nogTeGaan = trainingen.filter((t) => t.status === 'gepland' && t.datum >= vandaag);

  const rij = (t) => {
    const loopje = t.loopjeId ? loopjes.find((l) => l.id === t.loopjeId) : null;
    let sub, rechts = '';
    if (loopje) {
      const s = berekenScore(t, loopje, niveauOp(loopje.datum));
      sub = `${km(loopje.afstandKm, 1)} km · ${tijd(loopje.duurSec)} · ${tempo(loopje.duurSec / loopje.afstandKm)} /km`;
      rechts = s ? `<span class="loopje-score">${s.score}</span>` : '';
    } else if (t.status === 'gedaan') {
      sub = 'gedaan';
      rechts = '<span class="status klaar">✓</span>';
    } else if (t.status === 'vervallen') {
      sub = `vervallen${t.reden ? ` · ${t.reden.toLowerCase()}` : ''}`;
    } else if (t.datum < vandaag) {
      sub = `${maatTekst(t, niveau)} · <span class="status gemist">gemist</span>`;
    } else {
      sub = `${maatTekst(t, niveau)}${t.datum === vandaag ? ' · <span class="roze">vandaag</span>' : ''}`;
    }
    const href = loopje ? `#loopje/${loopje.id}` : `#training/${t.id}`;
    return `
      <a class="plan-rij loopje-rij${t.datum < vandaag && !loopje ? ' is-voorbij' : ''}" href="${href}">
        <span class="plan-dag">${datum.dagKort(t.datum).split(' ').slice(0, 2).join(' ')}</span>
        <span class="plan-wat"><span class="plan-titel">${t.titel}</span><span class="plan-sub">${sub}</span></span>
        ${rechts}
      </a>`;
  };
  // Extra loopjes (niet uit het plan) deze week
  const extra = loopjes.filter((l) => !l.trainingId).map((l) => `
    <a class="plan-rij loopje-rij" href="#loopje/${l.id}">
      <span class="plan-dag">${datum.dagKort(l.datum).split(' ').slice(0, 2).join(' ')}</span>
      <span class="plan-wat"><span class="plan-titel">Extra loopje</span><span class="plan-sub">${km(l.afstandKm, 1)} km · ${tijd(l.duurSec)}</span></span>
    </a>`).join('');

  el.innerHTML = `
    <a class="terug" href="#vandaag">${TERUG} Vandaag</a>
    <h1 class="scherm-titel">Week ${week.nr}</h1>
    <p class="toelichting">${weekLabel(week)} · ${datum.kort(week.start)} – ${datum.kort(zondag)}</p>
    <div class="tegels">
      <div class="tegel"><p>Gelopen</p><p class="getal">${km(gelopenKm)}<span class="eenheid"> / ${km(geplandKm)} km</span></p></div>
      <div class="tegel"><p>Nog te gaan</p><p class="getal">${nogTeGaan.length}<span class="eenheid"> ${nogTeGaan.length === 1 ? 'training' : 'trainingen'}</span></p></div>
    </div>
    <div class="plan-week"><div class="plan-rijen" style="border-top:0">${trainingen.map(rij).join('')}${extra}</div></div>`;
}
