// Loopje handmatig toevoegen. Staat er die dag een training in het plan, dan wordt
// het loopje daaraan gekoppeld en is de training voltooid.
import { voegToe } from '../loopjes.js';
import { openTrainingenOp, koppelLoopje, zoekTraining, voegMeldingToe } from '../planbeheer.js';
import { registreerUitslag, uitslagTekst } from '../uitslagen.js';
import { verdeelSplits } from '../score.js';
import { leesTijd, leesTempo, leesKm, tempo, tijd } from '../opmaak.js';
import { meld } from '../melding.js';
import * as datum from '../datum.js';

const TERUG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

// Soorten voor een loopje zonder geplande training
export const SOORTEN = [
  { id: 'rustig', naam: 'Rustig' }, { id: 'lang', naam: 'Lang' }, { id: 'drempel', naam: 'Tempo' },
  { id: 'interval', naam: 'Interval' }, { id: 'wedstrijd', naam: 'Wedstrijd' }, { id: 'ander', naam: 'Anders' },
];

// "6:31 6:24 5:33" (spaties, komma's, puntkomma's of enters ertussen) → [391, 384, 333]
function leesSplits(tekst) {
  const delen = String(tekst ?? '').trim().split(/[\s,;]+/).filter(Boolean);
  const waarden = delen.map(leesTempo);
  return waarden.includes(null) ? null : waarden;
}

export function toonLoopjeNieuw(el, startDatum, startTrainingId) {
  const vandaag = datum.vandaag();
  const v = {
    datum: startDatum && startDatum <= vandaag ? startDatum : vandaag,
    trainingId: startTrainingId ?? null,
    soort: 'rustig',
    afstand: '',
    tijd: '',
    splits: '',
    testTijd: '',
    testZelf: false,
  };
  // Standaard koppelen aan de (enige) open training van die dag
  const kiesStandaard = () => {
    const open = openTrainingenOp(v.datum);
    if (!open.some((t) => t.id === v.trainingId)) v.trainingId = open[0]?.id ?? null;
  };
  kiesStandaard();

  function teken() {
    const open = openTrainingenOp(v.datum);
    const gekozen = v.trainingId ? zoekTraining(v.trainingId)?.training : null;
    el.innerHTML = `
      <a class="terug" href="#loopjes">${TERUG} Loopjes</a>
      <h1 class="scherm-titel">Loopje toevoegen</h1>
      <div class="veld"><label for="l-datum">Datum</label>
        <input id="l-datum" type="date" data-veld="datum" max="${vandaag}" value="${v.datum}"></div>
      ${open.length ? `
        <div class="veld"><span class="label">Hoort bij</span>
          <div class="keuzes">
            ${open.map((t) => `<button type="button" class="keuze" data-training="${t.id}" aria-pressed="${v.trainingId === t.id}">${t.titel}<small>gepland · ${t.afstandKm ? `${String(t.afstandKm).replace('.', ',')} km` : ''}</small></button>`).join('')}
            <button type="button" class="keuze" data-training="" aria-pressed="${!v.trainingId}">Extra loopje<small>niet uit het plan</small></button>
          </div>
        </div>` : ''}
      ${!gekozen ? `
        <div class="veld"><span class="label">Soort</span>
          <div class="chips">${SOORTEN.map((s) => `<button type="button" class="keuze" data-soort="${s.id}" aria-pressed="${v.soort === s.id}">${s.naam}</button>`).join('')}</div>
        </div>` : ''}
      <div class="velden-rij">
        <div class="veld"><label for="l-afstand">Afstand (km)</label>
          <input id="l-afstand" data-veld="afstand" inputmode="decimal" placeholder="bijv. 8,0" value="${v.afstand}"></div>
        <div class="veld"><label for="l-tijd">Tijd (u:mm:ss)</label>
          <input id="l-tijd" data-veld="tijd" inputmode="numeric" placeholder="bijv. 48:30" value="${v.tijd}"></div>
      </div>
      <p class="toelichting" data-gem></p>
      <div class="veld"><label for="l-splits">Tijden per km (optioneel)</label>
        <textarea id="l-splits" data-veld="splits" rows="3" placeholder="bijv. 6:31 6:24 5:33 5:36">${v.splits}</textarea>
        <span class="label">Eén tijd per hele kilometer, met spaties ertussen. Zonder tijden per km beoordeelt de app alleen je gemiddelde.</span>
      </div>
      ${gekozen?.type === 'test' ? `
        <div class="veld"><label for="l-test">Tijd over de 5 km test (zonder in- en uitlopen)</label>
          <input id="l-test" data-veld="testTijd" inputmode="numeric" placeholder="bijv. 26:30" value="${v.testTijd}">
          <span class="label">Met tijden per km vult de app dit zelf in. Hiermee worden je tempo's bijgewerkt.</span></div>` : ''}
      ${gekozen?.type === 'wedstrijd' || (!gekozen && v.soort === 'wedstrijd') ? '<p class="info">Een wedstrijduitslag telt als test: je tempo\'s en voorspelling worden bijgewerkt.</p>' : ''}
      <p class="fout" role="alert"></p>
      <button class="knop-hoofd" type="button" data-actie="opslaan">Opslaan</button>`;
    werkGemiddeldeBij();
  }

  function werkGemiddeldeBij() {
    const a = leesKm(v.afstand), t = leesTijd(v.tijd);
    el.querySelector('[data-gem]').textContent = a && t ? `Gemiddeld ${tempo(t / a)} /km` : '';
  }

  function controleer() {
    const afstandKm = leesKm(v.afstand);
    const duurSec = leesTijd(v.tijd);
    if (!v.datum || v.datum > vandaag) return { fout: 'Kies een datum tot en met vandaag.' };
    if (!afstandKm || afstandKm > 100) return { fout: 'Vul de afstand in, bijvoorbeeld 8,0.' };
    if (!duurSec) return { fout: 'Vul de tijd in, bijvoorbeeld 48:30 of 1:02:15.' };
    const gem = duurSec / afstandKm;
    if (gem < 150 || gem > 900) return { fout: 'Afstand en tijd lijken niet bij elkaar te passen. Kijk ze nog even na.' };
    let splits = [];
    if (v.splits.trim()) {
      splits = leesSplits(v.splits);
      if (!splits) return { fout: 'Tijden per km: gebruik min:sec, bijvoorbeeld 6:31 6:24.' };
      const min = Math.floor(afstandKm), max = Math.ceil(afstandKm);
      if (splits.length < min || splits.length > max) {
        return { fout: `Vul ${min === max ? min : `${min} of ${max}`} tijden in (één per hele km); nu ${splits.length}.` };
      }
    }
    let testSec = null;
    if (zoekTraining(v.trainingId ?? '')?.training.type === 'test') {
      testSec = leesTijd(v.testTijd);
      if (!testSec || testSec / 5 < 150 || testSec / 5 > 900) return { fout: 'Vul de tijd over de 5 km test in, bijvoorbeeld 26:30.' };
      if (testSec > duurSec) return { fout: 'De testtijd kan niet langer zijn dan de totale tijd.' };
    }
    return { afstandKm, duurSec, splits, testSec };
  }

  // Testloop: tel de km-tijden van het 5 km-deel op (tenzij ze de tijd zelf heeft ingevuld)
  function vulTesttijdIn() {
    const training = zoekTraining(v.trainingId ?? '')?.training;
    if (training?.type !== 'test' || v.testZelf) return;
    const splits = leesSplits(v.splits);
    if (!splits?.length) return;
    const zones = verdeelSplits(training.onderdelen, splits).map((i) => training.onderdelen[i]?.zone);
    const deel = splits.filter((_, k) => zones[k] === 'test');
    if (deel.length !== 5) return;
    v.testTijd = tijd(deel.reduce((a, b) => a + b, 0));
    const veld = el.querySelector('#l-test');
    if (veld) veld.value = v.testTijd;
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.training !== undefined) { v.trainingId = knop.dataset.training || null; teken(); return; }
    if (knop.dataset.soort) { v.soort = knop.dataset.soort; teken(); return; }
    if (knop.dataset.actie === 'opslaan') {
      const r = controleer();
      if (r.fout) { el.querySelector('.fout').textContent = r.fout; return; }
      const training = v.trainingId ? zoekTraining(v.trainingId)?.training : null;
      const [loopje] = voegToe({
        datum: v.datum,
        type: training?.type ?? v.soort,
        afstandKm: r.afstandKm,
        duurSec: r.duurSec,
        splits: r.splits,
        bron: 'handmatig',
        trainingId: training?.id ?? null,
      });
      if (training) koppelLoopje(training.id, loopje.id);
      // Testloop of wedstrijd: uitslag telt als prestatie en werkt de tempo's bij
      const soort = training?.type === 'test' ? 'test' : (loopje.type === 'wedstrijd' ? 'wedstrijd' : null);
      if (soort) {
        const uitslag = soort === 'test'
          ? { soort, afstandKm: 5, duurSec: r.testSec }
          : { soort, afstandKm: r.afstandKm, duurSec: r.duurSec };
        voegMeldingToe(uitslagTekst(registreerUitslag(loopje, uitslag), soort));
      }
      meld('Loopje opgeslagen');
      location.hash = `loopje/${loopje.id}`;
    }
  });

  el.addEventListener('input', (e) => {
    const veld = e.target.dataset.veld;
    if (!veld || veld === 'datum') return;
    v[veld] = e.target.value;
    if (veld === 'testTijd') v.testZelf = true;
    el.querySelector('.fout').textContent = '';
    werkGemiddeldeBij();
    if (veld === 'splits') vulTesttijdIn();
  });
  // Andere datum: opnieuw kijken welke training erbij hoort
  el.addEventListener('change', (e) => {
    if (e.target.dataset.veld !== 'datum') return;
    v.datum = e.target.value;
    kiesStandaard();
    teken();
  });

  teken();
}
