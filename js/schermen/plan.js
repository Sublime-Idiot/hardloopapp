// Plan-scherm: alle weken van het plan, per week de trainingen.
import { haal } from '../store.js';
import { huidigNiveau } from '../niveau.js';
import { doelInfo } from '../doelen.js';
import { weekLabel, maatTekst } from './trainingweergave.js';
import { geldigTussendoel } from '../plan.js';
import * as datum from '../datum.js';
import { km } from '../opmaak.js';

const VINK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SLOT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function rijHtml(t, niveau, vandaag) {
  const gemist = t.status === 'gepland' && t.datum < vandaag && t.type !== 'kracht';
  const status = t.status === 'gedaan'
    ? `<span class="status klaar" aria-label="Voltooid">${VINK}</span>`
    : t.status === 'vervallen' ? '<span class="status gemist">vervallen</span>'
    : gemist ? '<span class="status gemist">gemist</span>' : '';
  const aangepast = t.status === 'gepland' && t.reden ? ` · <span class="paars">${t.reden.split(':')[0].toLowerCase()}</span>` : '';
  return `
    <a class="plan-rij${t.datum === vandaag ? ' is-vandaag' : ''}${t.datum < vandaag || t.status === 'vervallen' ? ' is-voorbij' : ''}" href="#training/${t.id}">
      <span class="plan-dag">${datum.dagKort(t.datum).split(' ').slice(0, 2).join(' ')}</span>
      <span class="plan-wat">
        <span class="plan-titel">${t.titel}${t.vast ? ` <span class="slot" aria-label="Vastgezet">${SLOT}</span>` : ''}</span>
        <span class="plan-sub">${maatTekst(t, niveau)}${t.sleutel ? ' · <span class="roze">sleutel</span>' : ''}${aangepast}</span>
      </span>
      ${status}
    </a>`;
}

// Uitleg bij de lange duurlopen (alleen bij doelen met een eigen opbouw)
function langHtml(l) {
  if (!l) return '';
  const zinnen = [];
  if (l.sprong) zinnen.push('Je tussendoel is een grotere stap dan 10% verder dan je langste loop ervoor. Loop het rustig, of kies een kortere afstand.');
  if (l.langsteKm < l.doelKm) zinnen.push(`Je langste duurloop wordt ${km(l.langsteKm)} km. Verder komen kan in deze tijd niet zonder te grote stappen.`);
  if ((l.sprong || l.langsteKm < l.doelKm) && !l.startBekend) zinnen.push('De app kent je langste loop van de afgelopen weken nog niet en begint daarom voorzichtig. <a href="#start">Langste loop invullen</a>');
  if (l.dagMinuten != null && l.duurMin > l.dagMinuten) zinnen.push(`Je langste duurloop duurt ± ${l.duurMin} minuten; op die dag heb je er ${l.dagMinuten} ingevuld. Plan daar op tijd ruimte voor.`);
  return zinnen.length ? `<div class="info">${zinnen.join(' ')}</div>` : '';
}

export function toonPlan(el) {
  const plan = haal('plan');
  const profiel = haal('profiel');
  if (!plan || !profiel) {
    el.innerHTML = `<div class="leeg-scherm"><h1>Plan</h1><p>Vul eerst je profiel in; daarna maakt de app je plan.</p>
      <a class="knop-hoofd" href="#start">Profiel invullen</a></div>`;
    return;
  }
  const niveau = huidigNiveau();
  const vandaag = datum.vandaag();
  const doel = doelInfo(profiel);
  const huidige = plan.weken.find((w) => vandaag >= w.start && vandaag <= datum.plusDagen(w.start, 6));
  const beperkt = plan.weken.some((w) => w.beperkt && w.start >= (huidige?.start ?? ''));

  const weken = plan.weken.map((w) => {
    const lopen = w.trainingen.filter((t) => t.type !== 'kracht');
    const omvang = plan.doel?.type === 'str'
      ? `${lopen.length}× lopen`
      : `${km(lopen.reduce((s, t) => s + t.afstandKm, 0))} km`;
    const open = w === huidige || (!huidige && w === plan.weken[0]);
    return `
      <details class="plan-week${w === huidige ? ' is-huidig' : ''}" ${open ? 'open' : ''}>
        <summary>
          <span><b>Week ${w.nr}</b> · ${weekLabel(w)}${w.nr % 4 === 0 && w.fase !== 'afbouwen' && plan.doel?.type !== 'str' ? ' · lichter' : ''}${w.afwijking ? ' · <span class="roze">aangepast</span>' : ''}</span>
          <span>${omvang}</span>
        </summary>
        <div class="plan-rijen">${w.trainingen.length ? w.trainingen.map((t) => rijHtml(t, niveau, vandaag)).join('') : '<p class="toelichting">Geen trainingen.</p>'}</div>
        ${datum.plusDagen(w.start, 6) >= vandaag && plan.doel?.type !== 'str'
          ? `<a class="knop week-aanpassen" href="#weekaanpassen/${w.start}">${w.afwijking ? 'Aanpassing wijzigen' : 'Week aanpassen'}</a>` : ''}
      </details>`;
  }).join('');

  el.innerHTML = `
    <h1 class="scherm-titel">Plan</h1>
    <p class="toelichting">${doel?.naam ?? ''}${plan.wedstrijdDatum ? ` · ${datum.kort(plan.wedstrijdDatum)}` : ''}${geldigTussendoel(profiel) ? ` · eerst ${km(profiel.tussendoel.afstandKm)} km op ${datum.kort(profiel.tussendoel.datum)}` : ''} · ${plan.weken.length} weken${huidige ? ` · nu week ${huidige.nr}` : ''}</p>
    ${plan.waarschuwing ? `<div class="info">${plan.waarschuwing}</div>` : ''}
    ${beperkt ? `<div class="info">Met je beschikbare tijd haalt het plan in sommige weken niet het volume dat bij je doel past. Meer minuten op een doordeweekse dag maken het plan beter. <a href="#beschikbaarheid">Beschikbaarheid aanpassen</a></div>` : ''}
    ${langHtml(plan.lang)}
    <div class="plan-weken">${weken}</div>`;

  el.querySelector('.plan-week.is-huidig')?.scrollIntoView({ block: 'start' });
}
