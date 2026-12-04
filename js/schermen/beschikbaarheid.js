// Beschikbaarheid per weekdag aanpassen. Daarna wordt het plan vanaf vandaag bijgewerkt.
import { haal, zet } from '../store.js';
import { werkPlanBij } from '../planbeheer.js';
import { meld } from '../melding.js';

const DAGNAMEN = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag', za: 'Zaterdag', zo: 'Zondag' };
const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

export function toonBeschikbaarheid(el) {
  const week = (haal('beschikbaarheid') ?? []).map((d) => ({ ...d }));

  function teken() {
    el.innerHTML = `
      <a class="terug" href="#instellingen">${TERUG} Profiel</a>
      <h1 class="scherm-titel">Wanneer kun je?</h1>
      <p class="toelichting">Tik op de dagen dat je kunt lopen, en vul rechts in hoeveel minuten je dan hebt.</p>
      <div class="keuzes">${week.map((d, i) => `
        <div class="dagrij">
          <button type="button" class="keuze" data-dag="${i}" aria-pressed="${d.kan}">${DAGNAMEN[d.dag]}<small>${d.kan ? 'kan' : 'kan niet'}</small></button>
          <input aria-label="Minuten op ${DAGNAMEN[d.dag].toLowerCase()}" data-minuten="${i}" inputmode="numeric" value="${d.minuten}" ${d.kan ? '' : 'disabled'}>
        </div>`).join('')}
      </div>
      <p class="fout" role="alert"></p>
      <p class="toelichting">Bij opslaan wordt je plan vanaf vandaag opnieuw ingedeeld. Voltooide en vastgezette trainingen blijven staan.</p>
      <button class="knop-hoofd" type="button" data-actie="opslaan">Opslaan</button>`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.dag) { week[knop.dataset.dag].kan = !week[knop.dataset.dag].kan; teken(); return; }
    if (knop.dataset.actie === 'opslaan') {
      const dagen = week.filter((d) => d.kan);
      const fout = dagen.length < 2 ? 'Kies minstens 2 dagen.'
        : dagen.some((d) => !(d.minuten >= 15 && d.minuten <= 300)) ? 'Minuten per dag: tussen 15 en 300.' : '';
      if (fout) { el.querySelector('.fout').textContent = fout; return; }
      zet('beschikbaarheid', week.map((d) => ({ dag: d.dag, kan: d.kan, minuten: Number(d.minuten) || 0 })));
      werkPlanBij();
      meld('Plan bijgewerkt vanaf vandaag');
      location.hash = 'plan';
    }
  });
  el.addEventListener('input', (e) => {
    if (e.target.dataset.minuten) week[e.target.dataset.minuten].minuten = Number(e.target.value);
    el.querySelector('.fout').textContent = '';
  });

  teken();
}
