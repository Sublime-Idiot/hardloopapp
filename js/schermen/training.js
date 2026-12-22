// Details van één training, met Verschuiven, Vastzetten, Vervangen, Lichter en Zwaarder.
import { huidigNiveau } from '../niveau.js';
import {
  zoekTraining, verschuifOpties, verschuifWaarschuwingen, verschuif,
  wisselVast, kanVervangen, vervang, kanAanpassen, pasAan,
} from '../planbeheer.js';
import { afbreekbaar, maatHtml, blokkenHtml, UITLEG, weekLabel } from './trainingweergave.js';
import { meld } from '../melding.js';
import { zoekActiviteit, naamVanActiviteit, VERVANGBAAR } from '../activiteiten.js';
import { routineVoor, oefeningen, WARMING_UP } from '../kracht.js';
import { zetKrachtGedaan } from '../planbeheer.js';
import * as datum from '../datum.js';

// Oefeningen van een krachttraining (routine A of B, zwaarte naar plan-week)
function krachtHtml({ plan, week }, t) {
  const routine = routineVoor(plan, t.id);
  const lijst = oefeningen(routine, week.nr);
  return `
    <p class="toelichting">Routine ${routine} · ${lijst[0].sets} rondes. Eerst warm worden: ${WARMING_UP} Tussen de sets ±30 seconden rust.</p>
    <div class="oefeningen">${lijst.map((o) => `
      <details class="oefening">
        <summary><span>${o.naam}</span><b>${o.dosis}</b></summary>
        <p>${o.uitleg}</p>
        <p class="toelichting" style="font-size:13px">Makkelijker: ${o.makkelijker}</p>
      </details>`).join('')}
    </div>
    ${t.datum <= datum.vandaag() ? `<button class="knop" type="button" data-actie="kracht-gedaan" data-waarde="${t.status === 'gedaan' ? 'nee' : 'ja'}">${t.status === 'gedaan' ? 'Toch niet gedaan' : 'Gedaan'}</button>` : ''}`;
}

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

export function toonTraining(el, id, modus) {
  let toonVerschuiven = modus === 'verschuiven';

  function teken() {
    const gevonden = zoekTraining(id);
    if (!gevonden) {
      el.innerHTML = `<a class="terug" href="#plan">${TERUG} Plan</a><p class="toelichting">Deze training bestaat niet meer.</p>`;
      return;
    }
    const { week, training: t } = gevonden;
    const niveau = huidigNiveau();
    const vandaag = datum.vandaag();
    const voorbij = t.datum < vandaag;
    const gedaan = t.status === 'gedaan';
    const vervallen = t.status === 'vervallen';
    const label = gedaan ? '<p class="label-gedempt">Voltooid</p>'
      : vervallen ? '<p class="label-gedempt">Vervallen</p>'
      : voorbij ? '<p class="label-gedempt">Niet gedaan</p>'
      : t.sleutel ? '<p class="label-roze">Sleuteltraining</p>' : '<p class="label-gedempt">Training</p>';
    const stappen = Math.abs(t.aanpassing ?? 0);
    const aanpassing = [
      t.reden ? `<p class="info">${t.reden}.</p>` : '',
      stappen && !vervallen ? `<p class="toelichting">${stappen} ${stappen === 1 ? 'stap' : 'stappen'} ${t.aanpassing < 0 ? 'lichter' : 'zwaarder'} gemaakt (maximaal 2).</p>` : '',
    ].join('');

    let acties = '';
    if (!gedaan && !voorbij && !vervallen) {
      const opties = toonVerschuiven ? verschuifOpties(id) : [];
      acties = `
        <div class="acties">
          <button class="knop" type="button" data-actie="verschuiven" aria-expanded="${toonVerschuiven}">Verschuiven</button>
          <button class="knop" type="button" data-actie="vast">${t.vast ? 'Losmaken' : 'Vastzetten'}</button>
          <button class="knop" type="button" data-actie="vervang" ${kanVervangen(t) ? '' : 'disabled'}>Vervangen</button>
          <button class="knop" type="button" data-actie="lichter" ${kanAanpassen(t, -1) ? '' : 'disabled'}>Lichter</button>
          <button class="knop" type="button" data-actie="zwaarder" ${kanAanpassen(t, 1) ? '' : 'disabled'}>Zwaarder</button>
        </div>
        ${toonVerschuiven ? `
          <div class="sectie">
            <h2>Naar welke dag?</h2>
            ${opties.length ? `<div class="chips">${opties.map((o) => `
              <button type="button" class="keuze" data-naar="${o.datum}" ${o.kan ? '' : 'disabled'}>
                ${datum.dagKort(o.datum).split(' ').slice(0, 2).join(' ')}${!o.beschikbaar ? ' · kan niet' : ''}${o.bezet.some((b) => b.type !== 'kracht') ? ' · wisselen' : ''}
              </button>`).join('')}</div>
              <p class="toelichting">Staat er al een loop op die dag, dan wisselen de twee van dag.</p>`
            : '<p class="toelichting">Er zijn deze week geen andere dagen meer over.</p>'}
          </div>` : ''}
        <p class="toelichting acties-uitleg">${t.vast ? 'Vastgezet: blijft staan als het plan opnieuw wordt gemaakt.' : 'Vastzetten: deze training blijft staan als het plan opnieuw wordt gemaakt.'}${kanVervangen(t) ? ' Vervangen: een andere vorm met hetzelfde doel.' : ''}</p>`;
    }

    el.innerHTML = `
      <a class="terug" href="#plan">${TERUG} Plan</a>
      <div class="kopregel" style="margin-top:-14px"><span>${datum.lang(t.datum)}</span><span>Week ${week.nr} · ${weekLabel(week)}</span></div>
      <div>
        ${label}
        <h2 class="training-naam">${afbreekbaar(t.titel)}</h2>
        <p class="training-maat">${maatHtml(t, niveau)}</p>
      </div>
      ${t.onderdelen.length ? blokkenHtml(t, niveau) : ''}
      ${t.type === 'kracht' ? krachtHtml(gevonden, t) : `<p class="toelichting">${UITLEG[t.type] ?? ''}</p>`}
      ${aanpassing}
      ${gedaan && t.loopjeId ? `<a class="knop" href="#loopje/${t.loopjeId}">Bekijk loopje</a>` : ''}
      ${gedaan && t.activiteitId ? `<a class="knop" href="#activiteit/${t.activiteitId}">Vervangen door ${naamVanActiviteit(zoekActiviteit(t.activiteitId) ?? {}).toLowerCase()}</a>` : ''}
      ${t.status === 'gepland' && t.type !== 'kracht' && t.datum <= vandaag ? `<a class="ook-vandaag" href="#loopje-nieuw/${t.datum}/${t.id}">${voorbij ? 'Toch gelopen?' : 'Gelopen?'} <span class="roze">Voer je loopje in</span></a>` : ''}
      ${t.status === 'gepland' && VERVANGBAAR.has(t.type) && t.datum <= vandaag ? `<a class="ook-vandaag" href="#activiteit-nieuw/${t.datum}/${t.id}">Iets anders gedaan? <span class="roze">Bijv. een dansles</span></a>` : ''}
      ${acties}`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop || knop.disabled) return;
    const actie = knop.dataset.actie;
    if (actie === 'verschuiven') toonVerschuiven = !toonVerschuiven;
    else if (actie === 'vast') meld(wisselVast(id) ? 'Vastgezet' : 'Losgemaakt');
    else if (actie === 'vervang') meld(`Vervangen door: ${vervang(id).onderdelen.find((o) => o.zone !== 'rustig')?.label ?? 'andere vorm'}`);
    else if (actie === 'lichter') { pasAan(id, -1); meld('Lichter gemaakt'); }
    else if (actie === 'zwaarder') { pasAan(id, 1); meld('Zwaarder gemaakt'); }
    else if (actie === 'kracht-gedaan') { zetKrachtGedaan(id, knop.dataset.waarde === 'ja'); meld(knop.dataset.waarde === 'ja' ? 'Krachttraining gedaan' : 'Weer open gezet'); }
    else if (knop.dataset.naar) {
      const naar = knop.dataset.naar;
      const waarschuwingen = verschuifWaarschuwingen(id, naar);
      if (waarschuwingen.length && !confirm(`${waarschuwingen.join('\n')}\n\nToch verschuiven?`)) return;
      verschuif(id, naar);
      toonVerschuiven = false;
      meld(`Verschoven naar ${datum.dagKort(naar)}`);
    }
    teken();
  });

  teken();
}
