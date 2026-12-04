// Schermen voor bijsturen vanuit Profiel: ziek/blessure melden, testloop inplannen, records.
import { actievePauze, meldPauze, weerFit, testloopWaarschuwingen, planTestloop } from '../planbeheer.js';
import { besteTijden, voegRecordToe, verwijderRecord, RECORD_AFSTANDEN } from '../uitslagen.js';
import { leesTijd, leesKm, tijd, tempo, km } from '../opmaak.js';
import { meld } from '../melding.js';
import * as datum from '../datum.js';

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const terug = `<a class="terug" href="#instellingen">${TERUG} Profiel</a>`;

// ---------- Ziek of geblesseerd ----------
export function toonPauze(el) {
  const v = { soort: 'ziek', van: datum.vandaag() };

  function teken() {
    const pauze = actievePauze();
    if (pauze) {
      el.innerHTML = `${terug}
        <h1 class="scherm-titel">${pauze.soort === 'blessure' ? 'Geblesseerd' : 'Ziek'}</h1>
        <p class="toelichting">Gemeld sinds ${datum.lang(pauze.van).toLowerCase()}. Je plan staat stil.</p>
        ${pauze.soort === 'blessure' ? '<div class="info">Houden de klachten aan, of wordt het erger? Laat je adviseren door een arts of fysiotherapeut.</div>' : ''}
        <button class="knop-hoofd" type="button" data-actie="fit">Ik ben weer fit</button>`;
      return;
    }
    el.innerHTML = `${terug}
      <h1 class="scherm-titel">Ziek of geblesseerd</h1>
      <p class="toelichting">Je plan pauzeert. Trainingen in die periode vervallen en hoef je niet in te halen. Als je weer fit bent, bouw je rustig op: hoe langer de pauze, hoe voorzichtiger.</p>
      <div class="chips">
        <button type="button" class="keuze" data-soort="ziek" aria-pressed="${v.soort === 'ziek'}">Ziek</button>
        <button type="button" class="keuze" data-soort="blessure" aria-pressed="${v.soort === 'blessure'}">Blessure</button>
      </div>
      <div class="veld"><label for="p-van">Sinds</label>
        <input id="p-van" type="date" max="${datum.vandaag()}" value="${v.van}"></div>
      ${v.soort === 'blessure' ? '<div class="info">Bij een blessure: rust, en laat je bij aanhoudende klachten adviseren door een arts of fysiotherapeut.</div>' : ''}
      <button class="knop-hoofd" type="button" data-actie="meld">Melden</button>`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.soort) { v.soort = knop.dataset.soort; teken(); return; }
    if (knop.dataset.actie === 'meld') {
      v.van = el.querySelector('#p-van').value || datum.vandaag();
      meldPauze(v.soort, v.van);
      meld(v.soort === 'blessure' ? 'Blessure gemeld, plan staat stil' : 'Ziek gemeld, plan staat stil');
      location.hash = 'vandaag';
    }
    if (knop.dataset.actie === 'fit') {
      weerFit(); // zet zelf een melding met hoe ze weer opbouwt
      location.hash = 'vandaag';
    }
  });
  el.addEventListener('change', (e) => { if (e.target.id === 'p-van') v.van = e.target.value; });

  teken();
}

// ---------- Testloop inplannen ----------
export function toonTestloopInplannen(el) {
  const min = datum.vandaag();
  el.innerHTML = `${terug}
    <h1 class="scherm-titel">Testloop inplannen</h1>
    <p class="toelichting">Na het inlopen 5 km zo hard als verantwoord gaat. De uitslag werkt je tempo's en voorspelling bij. Het plan doet dit zelf ongeveer elke 8 weken; hier kun je er zelf een kiezen.</p>
    <div class="veld"><label for="t-datum">Datum</label>
      <input id="t-datum" type="date" min="${min}" value="${min}"></div>
    <p class="fout" role="alert"></p>
    <button class="knop-hoofd" type="button" data-actie="plan">Inplannen</button>`;

  el.querySelector('[data-actie="plan"]').addEventListener('click', () => {
    const dag = el.querySelector('#t-datum').value;
    if (!dag || dag < min) { el.querySelector('.fout').textContent = 'Kies een datum vanaf vandaag.'; return; }
    const waarschuwingen = testloopWaarschuwingen(dag);
    if (waarschuwingen.includes('Deze datum valt buiten je plan.')) { el.querySelector('.fout').textContent = 'Deze datum valt buiten je plan.'; return; }
    if (waarschuwingen.length && !confirm(`${waarschuwingen.join('\n')}\n\nToch inplannen?`)) return;
    planTestloop(dag);
    meld(`Testloop ingepland op ${datum.dagKort(dag)}`);
    location.hash = 'plan';
  });
}

// ---------- Records ----------
export function toonRecords(el) {
  const v = { afstand: '5', anders: '', tijd: '', datum: '' };
  const BRON = { record: 'ingevoerd', test: 'testloop', wedstrijd: 'wedstrijd', opgegeven: 'opgegeven tijd' };

  function teken() {
    const lijst = besteTijden();
    el.innerHTML = `${terug}
      <h1 class="scherm-titel">Records</h1>
      ${lijst.length ? `<div class="tempolijst">${lijst.map((r) => `
        <div>
          <span>${RECORD_AFSTANDEN.find((a) => Math.abs(a.afstandKm - r.afstandKm) < 0.05)?.naam ?? `${km(r.afstandKm)} km`}<br>
            <small>${r.datum ? datum.kort(r.datum) : ''} · ${BRON[r.waar] ?? ''} · ${tempo(r.duurSec / r.afstandKm)} /km</small></span>
          <span style="display:flex;align-items:center;gap:6px"><b>${tijd(r.duurSec)}</b>${r.waar === 'record' && r.id ? `<button class="icoonknop" type="button" data-weg="${r.id}" aria-label="Record verwijderen" style="margin-right:-12px">✕</button>` : ''}</span>
        </div>`).join('')}</div>`
        : '<p class="toelichting">Nog geen records.</p>'}
      <p class="toelichting" style="font-size:13px">Je beste tijd per afstand, uit testlopen, wedstrijden en wat je zelf invoert.</p>
      <section class="sectie">
        <h2>Oud record invoeren</h2>
        <div class="chips">
          ${[['5', '5 km'], ['10', '10 km'], ['21.0975', 'Halve'], ['42.195', 'Marathon'], ['anders', 'Anders']]
            .map(([w, n]) => `<button type="button" class="keuze" data-afstand="${w}" aria-pressed="${v.afstand === w}">${n}</button>`).join('')}
        </div>
        ${v.afstand === 'anders' ? `<div class="veld"><label for="r-km">Afstand (km)</label><input id="r-km" data-v="anders" inputmode="decimal" value="${v.anders}"></div>` : ''}
        <div class="velden-rij">
          <div class="veld"><label for="r-tijd">Tijd (u:mm:ss)</label><input id="r-tijd" data-v="tijd" inputmode="numeric" placeholder="bijv. 55:40" value="${v.tijd}"></div>
          <div class="veld"><label for="r-datum">Wanneer</label><input id="r-datum" data-v="datum" type="date" max="${datum.vandaag()}" value="${v.datum}"></div>
        </div>
        <p class="fout" role="alert"></p>
        <button class="knop" type="button" data-actie="bewaar">Record bewaren</button>
        <p class="toelichting" style="font-size:13px">Oude records tellen niet mee voor je tempo's; daarvoor gebruikt de app alleen recente testlopen en wedstrijden.</p>
      </section>`;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.afstand) { v.afstand = knop.dataset.afstand; teken(); return; }
    if (knop.dataset.weg) {
      if (!confirm('Dit record verwijderen?')) return;
      verwijderRecord(knop.dataset.weg); teken(); return;
    }
    if (knop.dataset.actie === 'bewaar') {
      const afstandKm = v.afstand === 'anders' ? leesKm(v.anders) : Number(v.afstand);
      const duurSec = leesTijd(v.tijd);
      const fout = !afstandKm || afstandKm > 100 ? 'Vul de afstand in.'
        : !duurSec || duurSec / afstandKm < 150 || duurSec / afstandKm > 900 ? 'Vul een tijd in die bij de afstand past, bijvoorbeeld 55:40.'
        : !v.datum ? 'Kies wanneer je dit liep.' : '';
      if (fout) { el.querySelector('.fout').textContent = fout; return; }
      voegRecordToe({ afstandKm, duurSec, datum: v.datum });
      Object.assign(v, { tijd: '', datum: '', anders: '' });
      meld('Record bewaard');
      teken();
    }
  });
  el.addEventListener('input', (e) => { if (e.target.dataset.v) v[e.target.dataset.v] = e.target.value; });

  teken();
}
