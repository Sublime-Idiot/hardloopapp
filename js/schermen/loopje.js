// "Na de training": score, totalen, tijden per km in kleur, zwaarte en gevoel.
// Opbouw volgens het tweede scherm in design/concept-2b.html.
import { zoekLoopje, verwijder, kanVerwijderen } from '../loopjes.js';
import { zoekTraining, ontkoppelLoopje } from '../planbeheer.js';
import { feedbackVan, bewaarFeedback, verwijderFeedback, GEVOEL } from '../feedback.js';
import { berekenScore } from '../score.js';
import { verwijderUitslag } from '../uitslagen.js';
import { niveauOp } from '../niveau.js';
import { tempo, tijd, km } from '../opmaak.js';
import { SOORTEN } from './loopjenieuw.js';
import { meld } from '../melding.js';
import * as datum from '../datum.js';

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

// Monden van de vijf smileys (uit het design), van slecht naar top
const MONDEN = ['M8 16.5c2.4-2 5.6-2 8 0', 'M8.5 15.5c2.2-1 4.8-1 7 0', 'M8.5 15h7', 'M8.5 14c2 1.6 5 1.6 7 0', 'M8 13.5c2.4 3 5.6 3 8 0'];
const smiley = (i, gekozen) => `
  <button type="button" class="smiley" data-gevoel="${i + 1}" aria-label="${GEVOEL[i]}" aria-pressed="${gekozen}">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${gekozen ? 2 : 1.8}" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="${MONDEN[i]}"/></svg>
  </button>`;

export function naamVanLoopje(l, training) {
  return training?.titel ?? SOORTEN.find((s) => s.id === l.type)?.naam ?? 'Loopje';
}

// Staafjes per km: hoogte naar snelheid (snelste = 100%), kleur naar soort tempo
function splitsHtml(l, kmZones, niveau) {
  const s = l.splits;
  if (!s.length) return '<p class="toelichting">Geen tijden per km ingevuld.</p>';
  const snelst = Math.min(...s), traagst = Math.max(...s);
  const hoogte = (p) => (traagst === snelst ? 80 : Math.round(55 + (45 * (traagst - p)) / (traagst - snelst)));
  const rustigGrens = niveau?.tempos?.rustig[1];
  const isTempo = (i) => (kmZones
    ? !['rustig', 'herhaling'].includes(kmZones[i])
    : rustigGrens != null && s[i] < rustigGrens - 15);
  const veel = s.length > 10;
  const kolommen = `grid-template-columns: repeat(${s.length}, minmax(0, 1fr)); gap: ${veel ? 3 : 6}px`;
  return `
    <div class="splits">
      <p class="toelichting" style="font-size:13px">Per kilometer · <span class="roze">tempo</span> / <span style="color:var(--lichtpaars)">rustig</span></p>
      <div class="splits-balken" style="${kolommen}">
        ${s.map((p, i) => `<div class="${isTempo(i) ? 'k-tempo' : 'k-rustig'}" style="height:${hoogte(p)}%" title="km ${i + 1}: ${tempo(p)}"></div>`).join('')}
      </div>
      ${veel
        ? `<p class="toelichting" style="font-size:13px">Snelste km ${tempo(snelst)} · langzaamste ${tempo(traagst)}</p>`
        : `<div class="splits-tijden" style="${kolommen}">${s.map((p, i) => `<span class="${isTempo(i) ? 'roze' : ''}">${tempo(p)}</span>`).join('')}</div>`}
    </div>`;
}

// Hartslag en Training Effect uit Garmin: alleen tonen (schema en score doen er niets mee)
export function garminHtml(x) {
  const delen = [];
  if (x.hartslag?.gem) delen.push(`Hartslag gem. ${x.hartslag.gem}${x.hartslag.max ? `, max. ${x.hartslag.max}` : ''}`);
  if (x.trainingEffect) delen.push(`Training Effect aeroob ${x.trainingEffect.aeroob.toFixed(1).replace('.', ',')}, anaeroob ${x.trainingEffect.anaeroob.toFixed(1).replace('.', ',')}`);
  return delen.length ? `<p class="toelichting">${delen.join(' · ')}</p>` : '';
}

export function toonLoopje(el, id) {
  const l = zoekLoopje(id);
  if (!l) {
    el.innerHTML = `<a class="terug" href="#loopjes">${TERUG} Loopjes</a><p class="toelichting">Dit loopje bestaat niet meer.</p>`;
    return;
  }
  const training = l.trainingId ? zoekTraining(l.trainingId)?.training ?? null : null;
  const niveau = niveauOp(l.datum);
  const uitslag = berekenScore(training, l, niveau);
  const opgeslagen = feedbackVan(l.id);
  const f = { zwaarte: opgeslagen?.zwaarte ?? 5, gevoel: opgeslagen?.gevoel ?? null };

  function teken() {
    const vulling = ((f.zwaarte - 1) / 9) * 100;
    el.innerHTML = `
      <a class="terug" href="#loopjes">${TERUG} Loopjes</a>
      <div class="kopregel" style="margin-top:-14px"><span>${naamVanLoopje(l, training)} · ${datum.dagKort(l.datum)}</span><span>${training ? 'Voltooid' : 'Extra loopje'}</span></div>
      ${uitslag ? `
        <div class="score">
          <p class="score-getal">${uitslag.score}</p>
          <div><p class="toelichting" style="font-size:13px">van 100</p><p class="score-label">${uitslag.label}</p></div>
        </div>
        <p class="toelichting">${uitslag.uitleg}</p>` : ''}
      <div class="totalen">
        <div><p class="getal">${km(l.afstandKm, 1)}</p><p>km</p></div>
        <div><p class="getal">${tijd(l.duurSec)}</p><p>tijd</p></div>
        <div><p class="getal">${tempo(l.duurSec / l.afstandKm)}</p><p>gem. /km</p></div>
      </div>
      ${garminHtml(l)}
      ${splitsHtml(l, uitslag?.kmZones ?? null, niveau)}
      <div class="vraagblok">
        <div class="vraagkop"><p>Hoe zwaar voelde het?</p><p class="zwaarte-getal">${f.zwaarte}<span>/10</span></p></div>
        <input class="schuif" type="range" min="1" max="10" step="1" value="${f.zwaarte}" aria-label="Hoe zwaar voelde het, 1 tot 10" style="--vulling:${vulling}%">
        <div class="schuif-labels"><span>Licht</span><span>Maximaal</span></div>
      </div>
      <div class="vraagblok">
        <p class="vraagkop-tekst">Hoe voel je je?</p>
        <div class="smileys">${GEVOEL.map((_, i) => smiley(i, f.gevoel === i + 1)).join('')}</div>
      </div>
      <p class="fout" role="alert"></p>
      <button class="knop-hoofd opslaan" type="button" data-actie="opslaan">Opslaan</button>
      ${kanVerwijderen(l) ? '<button class="knop-tekst" type="button" data-actie="verwijder">Loopje verwijderen</button>' : ''}`;
  }

  el.addEventListener('input', (e) => {
    if (!e.target.classList.contains('schuif')) return;
    f.zwaarte = Number(e.target.value);
    e.target.style.setProperty('--vulling', `${((f.zwaarte - 1) / 9) * 100}%`);
    el.querySelector('.zwaarte-getal').innerHTML = `${f.zwaarte}<span>/10</span>`;
  });

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.gevoel) { f.gevoel = Number(knop.dataset.gevoel); teken(); return; }
    if (knop.dataset.actie === 'opslaan') {
      if (!f.gevoel) { el.querySelector('.fout').textContent = 'Kies nog hoe je je voelt.'; return; }
      bewaarFeedback(l.id, f);
      meld('Opgeslagen');
      location.hash = 'loopjes';
    }
    if (knop.dataset.actie === 'verwijder') {
      if (!confirm('Dit loopje verwijderen? De training in je plan staat dan weer open.')) return;
      ontkoppelLoopje(l.id);
      verwijderFeedback(l.id);
      verwijderUitslag(l.id);
      verwijder(l.id);
      meld('Loopje verwijderd');
      location.hash = 'loopjes';
    }
  });

  teken();
}
