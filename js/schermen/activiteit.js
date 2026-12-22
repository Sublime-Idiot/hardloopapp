// Andere training invoeren (zoals een dansles) en bekijken. Staat er die dag een rustige loop
// in het plan, dan kan de activiteit die vervangen: de loop telt dan als gedaan, niet als gemist.
import { voegActiviteitToe, zoekActiviteit, verwijderActiviteit, werkActiviteitBij, naamVanActiviteit, SOORTEN_ACTIVITEIT } from '../activiteiten.js';
import { rustigeLopenOp, koppelActiviteit, ontkoppelActiviteit, zoekTraining } from '../planbeheer.js';
import { meld } from '../melding.js';
import { garminHtml } from './loopje.js';
import * as datum from '../datum.js';

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

function zwaarteHtml(zwaarte) {
  const vulling = ((zwaarte - 1) / 9) * 100;
  return `
    <div class="vraagblok">
      <div class="vraagkop"><p>Hoe zwaar voelde het?</p><p class="zwaarte-getal">${zwaarte}<span>/10</span></p></div>
      <input class="schuif" type="range" min="1" max="10" step="1" value="${zwaarte}" aria-label="Hoe zwaar voelde het, 1 tot 10" style="--vulling:${vulling}%">
      <div class="schuif-labels"><span>Licht</span><span>Maximaal</span></div>
    </div>`;
}

export function toonActiviteitNieuw(el, startDatum, startTrainingId) {
  const vandaag = datum.vandaag();
  const v = {
    datum: startDatum && startDatum <= vandaag ? startDatum : vandaag,
    trainingId: startTrainingId ?? null,
    soort: 'dans',
    minuten: '',
    zwaarte: 5,
  };
  // Standaard de (enige) open rustige loop van die dag vervangen
  const kiesStandaard = () => {
    const open = rustigeLopenOp(v.datum);
    if (!open.some((t) => t.id === v.trainingId)) v.trainingId = open[0]?.id ?? null;
  };
  kiesStandaard();

  function teken() {
    const open = rustigeLopenOp(v.datum);
    el.innerHTML = `
      <a class="terug" href="#loopjes">${TERUG} Loopjes</a>
      <h1 class="scherm-titel">Andere training</h1>
      <div class="veld"><span class="label">Soort</span>
        <div class="chips">${SOORTEN_ACTIVITEIT.map((s) => `<button type="button" class="keuze" data-soort="${s.id}" aria-pressed="${v.soort === s.id}">${s.naam}</button>`).join('')}</div>
      </div>
      <div class="velden-rij">
        <div class="veld"><label for="a-datum">Datum</label>
          <input id="a-datum" type="date" data-veld="datum" max="${vandaag}" value="${v.datum}"></div>
        <div class="veld"><label for="a-minuten">Minuten</label>
          <input id="a-minuten" data-veld="minuten" inputmode="numeric" placeholder="bijv. 60" value="${v.minuten}"></div>
      </div>
      ${open.length ? `
        <div class="veld"><span class="label">In plaats van</span>
          <div class="keuzes">
            ${open.map((t) => `<button type="button" class="keuze" data-training="${t.id}" aria-pressed="${v.trainingId === t.id}">${t.titel}<small>gepland · telt dan als gedaan</small></button>`).join('')}
            <button type="button" class="keuze" data-training="" aria-pressed="${!v.trainingId}">Extra<small>de loop blijft staan</small></button>
          </div>
        </div>` : '<p class="toelichting">Een andere training kan een rustige loop van die dag vervangen. Een sleuteltraining kun je beter inhalen.</p>'}
      ${zwaarteHtml(v.zwaarte)}
      <p class="fout" role="alert"></p>
      <button class="knop-hoofd" type="button" data-actie="opslaan">Opslaan</button>`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.training !== undefined) { v.trainingId = knop.dataset.training || null; teken(); return; }
    if (knop.dataset.soort) { v.soort = knop.dataset.soort; teken(); return; }
    if (knop.dataset.actie === 'opslaan') {
      const minuten = Number(String(v.minuten).trim());
      const fout = el.querySelector('.fout');
      if (!v.datum || v.datum > vandaag) { fout.textContent = 'Kies een datum tot en met vandaag.'; return; }
      if (!Number.isInteger(minuten) || minuten < 5 || minuten > 600) { fout.textContent = 'Vul het aantal minuten in, bijvoorbeeld 60.'; return; }
      const a = voegActiviteitToe({ datum: v.datum, soort: v.soort, duurMin: minuten, zwaarte: v.zwaarte, bron: 'handmatig', trainingId: v.trainingId });
      if (a.trainingId) koppelActiviteit(a.trainingId, a.id);
      meld(`${naamVanActiviteit(a)} opgeslagen`);
      location.hash = 'loopjes';
    }
  });

  el.addEventListener('input', (e) => {
    if (e.target.classList.contains('schuif')) {
      v.zwaarte = Number(e.target.value);
      e.target.style.setProperty('--vulling', `${((v.zwaarte - 1) / 9) * 100}%`);
      el.querySelector('.zwaarte-getal').innerHTML = `${v.zwaarte}<span>/10</span>`;
      return;
    }
    const veld = e.target.dataset.veld;
    if (veld === 'minuten') { v.minuten = e.target.value; el.querySelector('.fout').textContent = ''; }
  });
  // Andere datum: opnieuw kijken welke rustige loop erbij hoort
  el.addEventListener('change', (e) => {
    if (e.target.dataset.veld !== 'datum') return;
    v.datum = e.target.value;
    kiesStandaard();
    teken();
  });

  teken();
}

export function toonActiviteit(el, id) {
  const a = zoekActiviteit(id);
  if (!a) {
    el.innerHTML = `<a class="terug" href="#loopjes">${TERUG} Loopjes</a><p class="toelichting">Deze training bestaat niet meer.</p>`;
    return;
  }
  const training = a.trainingId ? zoekTraining(a.trainingId)?.training ?? null : null;
  let zwaarte = a.zwaarte ?? 5;
  el.innerHTML = `
    <a class="terug" href="#loopjes">${TERUG} Loopjes</a>
    <div class="kopregel" style="margin-top:-14px"><span>${naamVanActiviteit(a)} · ${datum.dagKort(a.datum)}</span><span>${training ? 'In plaats van ' + training.titel.toLowerCase() : 'Extra training'}</span></div>
    <div class="totalen">
      <div><p class="getal">${a.duurMin}</p><p>minuten</p></div>
      ${a.hartslag?.gem ? `<div><p class="getal">${a.hartslag.gem}</p><p>gem. hartslag</p></div>` : ''}
    </div>
    ${garminHtml({ trainingEffect: a.trainingEffect })}
    ${zwaarteHtml(zwaarte)}
    <button class="knop-hoofd opslaan" type="button" data-actie="opslaan">Opslaan</button>
    ${a.bron === 'handmatig' ? `<button class="knop-tekst" type="button" data-actie="verwijder">Verwijderen</button>` : ''}`;

  el.addEventListener('input', (e) => {
    if (!e.target.classList.contains('schuif')) return;
    zwaarte = Number(e.target.value);
    e.target.style.setProperty('--vulling', `${((zwaarte - 1) / 9) * 100}%`);
    el.querySelector('.zwaarte-getal').innerHTML = `${zwaarte}<span>/10</span>`;
  });

  el.addEventListener('click', (e) => {
    const actie = e.target.closest('button')?.dataset.actie;
    if (actie === 'opslaan') {
      werkActiviteitBij(a.id, { zwaarte });
      meld('Opgeslagen');
      location.hash = 'loopjes';
    }
    if (actie !== 'verwijder') return;
    if (!confirm(`Deze training verwijderen?${training ? ' De rustige loop in je plan staat dan weer open.' : ''}`)) return;
    ontkoppelActiviteit(a.id);
    verwijderActiviteit(a.id);
    meld('Verwijderd');
    location.hash = 'loopjes';
  });
}
