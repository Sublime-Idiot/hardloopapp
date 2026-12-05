// Eén week aanpassen: dagen en minuten alleen voor die week, en minder of meer trainen.
// Het normale weekschema (Profiel → Beschikbaarheid) blijft het uitgangspunt voor andere weken.
import { haal } from '../store.js';
import { weekAfwijkingVan, zetWeekAfwijking } from '../planbeheer.js';
import { meld } from '../melding.js';
import * as datum from '../datum.js';

const DAGNAMEN = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag', za: 'Zaterdag', zo: 'Zondag' };
const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const EXTRA = [[-1, 'Minder', 'kortste rustige loop eraf'], [0, 'Normaal', 'zoals gepland'], [1, 'Meer', 'een rustige loop erbij']];

export function toonWeekAanpassen(el, weekStart) {
  const plan = haal('plan');
  const week = plan?.weken.find((w) => w.start === weekStart);
  if (!week) {
    el.innerHTML = `<a class="terug" href="#plan">${TERUG} Plan</a><p class="toelichting">Deze week bestaat niet in je plan.</p>`;
    return;
  }
  const bestaand = weekAfwijkingVan(weekStart);
  const standaard = haal('beschikbaarheid') ?? [];
  const v = {
    dagen: (bestaand?.beschikbaarheid ?? standaard).map((d) => ({ ...d })),
    extra: bestaand?.extra ?? 0,
  };
  const vandaag = datum.vandaag();

  function teken() {
    el.innerHTML = `
      <a class="terug" href="#plan">${TERUG} Plan</a>
      <h1 class="scherm-titel">Week ${week.nr} aanpassen</h1>
      <p class="toelichting">${datum.kort(week.start)} – ${datum.kort(datum.plusDagen(week.start, 6))}. Alleen deze week; je normale weekschema blijft voor de andere weken.</p>
      <div class="keuzes">${v.dagen.map((d, i) => {
        const dag = datum.plusDagen(week.start, i);
        const voorbij = dag < vandaag;
        return `
        <div class="dagrij">
          <button type="button" class="keuze" data-dag="${i}" aria-pressed="${d.kan}" ${voorbij ? 'disabled' : ''}>${DAGNAMEN[d.dag]} ${datum.kort(dag)}<small>${voorbij ? 'voorbij' : d.kan ? 'kan' : 'kan niet'}</small></button>
          <input aria-label="Minuten op ${DAGNAMEN[d.dag].toLowerCase()}" data-minuten="${i}" inputmode="numeric" value="${d.minuten}" ${d.kan && !voorbij ? '' : 'disabled'}>
        </div>`;
      }).join('')}
      </div>
      <div class="veld"><span class="label">Hoeveel trainen deze week?</span>
        <div class="keuzes">${EXTRA.map(([w, naam, uitleg]) => `<button type="button" class="keuze" data-extra="${w}" aria-pressed="${v.extra === w}">${naam}<small>${uitleg}</small></button>`).join('')}</div>
      </div>
      <p class="fout" role="alert"></p>
      <button class="knop-hoofd" type="button" data-actie="opslaan">Opslaan</button>
      ${bestaand ? '<button class="knop-tekst" type="button" data-actie="standaard">Terug naar mijn normale week</button>' : ''}
      <p class="toelichting" style="font-size:13px">Voltooide en vastgezette trainingen blijven staan.</p>`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop || knop.disabled) return;
    if (knop.dataset.dag) { v.dagen[knop.dataset.dag].kan = !v.dagen[knop.dataset.dag].kan; teken(); return; }
    if (knop.dataset.extra) { v.extra = Number(knop.dataset.extra); teken(); return; }
    if (knop.dataset.actie === 'standaard') {
      zetWeekAfwijking(weekStart, null);
      meld(`Week ${week.nr} volgt weer je normale schema`);
      location.hash = 'plan';
      return;
    }
    if (knop.dataset.actie === 'opslaan') {
      const dagen = v.dagen.filter((d) => d.kan);
      const fout = !dagen.length ? 'Kies minstens 1 dag.'
        : dagen.some((d) => !(d.minuten >= 15 && d.minuten <= 300)) ? 'Minuten per dag: tussen 15 en 300.' : '';
      if (fout) { el.querySelector('.fout').textContent = fout; return; }
      const gelijkAanStandaard = JSON.stringify(v.dagen.map((d) => [d.kan, Number(d.minuten)]))
        === JSON.stringify(standaard.map((d) => [d.kan, Number(d.minuten)]));
      const afwijking = gelijkAanStandaard && v.extra === 0 ? null : {
        beschikbaarheid: gelijkAanStandaard ? null : v.dagen.map((d) => ({ dag: d.dag, kan: d.kan, minuten: Number(d.minuten) || 0 })),
        extra: v.extra,
      };
      const nieuw = zetWeekAfwijking(weekStart, afwijking);
      meld(nieuw?.extraNietGelukt
        ? (v.extra === 1 ? 'Opgeslagen, maar er is geen vrije dag voor een extra loop' : 'Opgeslagen, maar er was geen rustige loop om weg te laten')
        : `Week ${week.nr} aangepast`);
      location.hash = 'plan';
    }
  });
  el.addEventListener('input', (e) => {
    if (e.target.dataset.minuten) v.dagen[e.target.dataset.minuten].minuten = Number(e.target.value);
    el.querySelector('.fout').textContent = '';
  });

  teken();
}
