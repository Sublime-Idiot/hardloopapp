// Rekenhulpen: tempo ↔ tijd ↔ afstand, en finishtijd voorspellen uit een recente tijd.
import { leesTijd, leesTempo, leesKm, tijd, tempo, km } from '../opmaak.js';
import { vdotUit, voorspel, tempos } from '../vdot.js';
import { tempoLijstHtml } from './tempolijst.js';

const AFSTANDEN = [['5 km', 5], ['10 km', 10], ['Halve marathon', 21.0975], ['Marathon', 42.195]];

export function toonRekenhulpen(el) {
  let zoek = 'tempo'; // wat ze wil weten: tempo, tijd of afstand
  const waarden = { afstand: '', tijd: '', tempo: '', vAfstand: '', vTijd: '' };

  const veld = (id, label, placeholder, modus = 'decimal') => `
    <div class="veld"><label for="r-${id}">${label}</label>
      <input id="r-${id}" data-w="${id}" inputmode="${modus}" placeholder="${placeholder}" value="${waarden[id]}"></div>`;

  function teken() {
    const invoer = {
      afstand: veld('afstand', 'Afstand (km)', 'bijv. 10'),
      tijd: veld('tijd', 'Tijd (u:mm:ss)', 'bijv. 55:00', 'numeric'),
      tempo: veld('tempo', 'Tempo (min:sec /km)', 'bijv. 5:30', 'numeric'),
    };
    el.innerHTML = `
      <button class="terug" type="button" data-actie="terug">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        Profiel
      </button>
      <h1 class="scherm-titel">Rekenhulpen</h1>

      <section class="sectie">
        <h2>Tempo, tijd en afstand</h2>
        <p>Wat wil je weten?</p>
        <div class="chips">
          ${['tempo', 'tijd', 'afstand'].map((z) => `<button type="button" class="keuze" data-zoek="${z}" aria-pressed="${zoek === z}">${z[0].toUpperCase() + z.slice(1)}</button>`).join('')}
        </div>
        <div class="velden-rij">${Object.keys(invoer).filter((k) => k !== zoek).map((k) => invoer[k]).join('')}</div>
        <div class="tegels" style="grid-template-columns:1fr"><div class="tegel"><p>${zoek[0].toUpperCase() + zoek.slice(1)}</p><p class="getal" data-uit="omrekenen">–</p></div></div>
      </section>

      <section class="sectie">
        <h2>Finishtijd voorspellen</h2>
        <p>Vul een recente tijd in waarin je alles gaf.</p>
        <div class="velden-rij">${veld('vAfstand', 'Gelopen afstand (km)', 'bijv. 5')}${veld('vTijd', 'Tijd (u:mm:ss)', 'bijv. 27:30', 'numeric')}</div>
        <div data-uit="voorspelling"></div>
      </section>`;
    reken();
  }

  function reken() {
    // Omrekenen
    const a = leesKm(waarden.afstand), t = leesTijd(waarden.tijd), p = leesTempo(waarden.tempo);
    let uit = '–';
    if (zoek === 'tempo' && a && t) uit = `${tempo(t / a)} /km`;
    if (zoek === 'tijd' && a && p) uit = tijd(a * p);
    if (zoek === 'afstand' && t && p) uit = `${km(t / p, 2)} km`;
    el.querySelector('[data-uit="omrekenen"]').textContent = uit;

    // Voorspellen
    const va = leesKm(waarden.vAfstand), vt = leesTijd(waarden.vTijd);
    const doel = el.querySelector('[data-uit="voorspelling"]');
    if (!va || !vt || vt / va < 150 || vt / va > 900) { doel.innerHTML = ''; return; }
    const vdot = vdotUit(va * 1000, vt);
    doel.innerHTML = `
      <div class="tempolijst">
        ${AFSTANDEN.map(([naam, afst]) => `<div><span>${naam}</span><b>${tijd(voorspel(vdot, afst * 1000))}</b></div>`).join('')}
      </div>
      <p class="toelichting" style="font-size:13px">VDOT ${vdot.toFixed(1).replace('.', ',')}. Een voorspelling gaat uit van training die bij de afstand past; voor een marathon is dat vaak optimistisch.</p>
      <h2 style="margin-top:8px">Tempo's bij deze tijd</h2>
      ${tempoLijstHtml(tempos(vdot))}`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.actie === 'terug') location.hash = 'instellingen';
    if (knop.dataset.zoek) { zoek = knop.dataset.zoek; teken(); }
  });
  el.addEventListener('input', (e) => {
    if (e.target.dataset.w) { waarden[e.target.dataset.w] = e.target.value; reken(); }
  });

  teken();
}
