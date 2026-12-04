// Voortgang: drempeltempo en voorspelde finishtijd over tijd, kilometers per week, records.
import { haal } from '../store.js';
import { niveauUit } from '../niveau.js';
import { alleLoopjes, loopjesTussen } from '../loopjes.js';
import { besteTijden, RECORD_AFSTANDEN } from '../uitslagen.js';
import { lijnGrafiek, staafGrafiek, activeerGrafieken } from './grafiek.js';
import { tempo, tijd, km } from '../opmaak.js';
import * as datum from '../datum.js';

const SOORT = { test: 'testloop', wedstrijd: 'wedstrijd', opgegeven: 'opgegeven tijd' };

function niveauHtml(profiel) {
  if (profiel?.doel?.type === 'str') {
    return '<p class="toelichting">Bij Start to Run meet de app nog geen tempo\'s. Na je eerste testloop zie je hier je ontwikkeling.</p>';
  }
  const metingen = [...(haal('testen') ?? [])].sort((a, b) => a.datum.localeCompare(b.datum))
    .map((p) => ({ p, n: niveauUit(p, profiel) })).filter((x) => x.n);
  if (!metingen.length) return '<p class="toelichting">Nog geen testloop of wedstrijd. Na je eerste testloop zie je hier je drempeltempo en voorspelling.</p>';

  const laatste = metingen.at(-1).n;
  const doelNaam = laatste.doel?.naam ?? 'doel';
  const tegels = `
    <div class="tegels">
      <div class="tegel"><p>Drempeltempo</p><p class="getal">${tempo(laatste.tempos.drempel)}</p></div>
      <div class="tegel"><p>${doelNaam} · voorspeld</p><p class="getal">${laatste.voorspellingSec ? tijd(laatste.voorspellingSec) : '–'}</p></div>
    </div>`;
  if (metingen.length < 2) {
    return `${tegels}<p class="toelichting">Eén meting tot nu toe (${SOORT[metingen[0].p.soort] ?? 'meting'}, ${datum.kort(metingen[0].p.datum)}). Na je volgende testloop zie je hier hoe je vooruitgaat.</p>`;
  }
  const label = (p) => datum.kort(p.datum);
  const drempel = lijnGrafiek({
    naam: 'Drempeltempo over tijd',
    omgekeerd: true,
    formatteer: (v) => tempo(v),
    punten: metingen.map(({ p, n }) => ({ label: label(p), waarde: n.tempos.drempel, tekst: `${label(p)} · ${SOORT[p.soort] ?? 'meting'}: drempel ${tempo(n.tempos.drempel)} /km` })),
  });
  const voorspelling = laatste.voorspellingSec ? lijnGrafiek({
    naam: `Voorspelde ${doelNaam} over tijd`,
    omgekeerd: true,
    formatteer: (v) => tijd(v),
    punten: metingen.map(({ p, n }) => ({ label: label(p), waarde: n.voorspellingSec, tekst: `${label(p)}: ${doelNaam.toLowerCase()} in ${tijd(n.voorspellingSec)}` })),
  }) : '';
  return `${tegels}
    <h3 class="grafiek-titel">Drempeltempo <small>sneller = hoger</small></h3>${drempel}
    ${voorspelling ? `<h3 class="grafiek-titel">Voorspelde ${doelNaam.toLowerCase()}</h3>${voorspelling}` : ''}`;
}

function kmHtml(plan) {
  const vandaag = datum.vandaag();
  const weken = (plan?.weken ?? []).filter((w) => w.start <= vandaag).slice(-12);
  if (!weken.length) return '<p class="toelichting">Nog geen weken in je plan.</p>';
  const data = weken.map((w) => {
    const gepland = w.trainingen.filter((t) => t.type !== 'kracht' && t.status !== 'vervallen').reduce((s, t) => s + (t.afstandKm || 0), 0);
    const gelopen = loopjesTussen(w.start, datum.plusDagen(w.start, 6)).reduce((s, l) => s + l.afstandKm, 0);
    const huidig = vandaag <= datum.plusDagen(w.start, 6);
    return { label: `wk ${w.nr}`, gepland, gelopen, huidig, tekst: `Week ${w.nr}${huidig ? ' (nu)' : ''}: ${km(gelopen)} van ${km(gepland)} km gelopen` };
  });
  const totaal = alleLoopjes().filter((l) => l.datum >= plan.start).reduce((s, l) => s + l.afstandKm, 0);
  return `${staafGrafiek({ weken: data, naam: 'Kilometers per week, gepland en gelopen' })}
    <p class="toelichting" style="font-size:13px">Sinds de start van je plan: ${km(totaal)} km gelopen.</p>`;
}

function recordsHtml() {
  const lijst = besteTijden();
  if (!lijst.length) return '<p class="toelichting">Nog geen records.</p>';
  return `<div class="tempolijst">${lijst.slice(0, 6).map((r) => `
    <div><span>${RECORD_AFSTANDEN.find((a) => Math.abs(a.afstandKm - r.afstandKm) < 0.05)?.naam ?? `${km(r.afstandKm)} km`}<br><small>${r.datum ? datum.kort(r.datum) : ''}</small></span><b>${tijd(r.duurSec)}</b></div>`).join('')}
  </div>`;
}

export function toonVoortgang(el) {
  const profiel = haal('profiel');
  const plan = haal('plan');
  if (!profiel) {
    el.innerHTML = '<div class="leeg-scherm"><h1>Voortgang</h1><p>Vul eerst je profiel in.</p><a class="knop-hoofd" href="#start">Profiel invullen</a></div>';
    return;
  }
  el.innerHTML = `
    <h1 class="scherm-titel">Voortgang</h1>
    <section class="sectie"><h2>Niveau</h2>${niveauHtml(profiel)}</section>
    <section class="sectie"><h2>Kilometers per week</h2>${kmHtml(plan)}</section>
    <section class="sectie"><h2>Records</h2>${recordsHtml()}<a class="knop" href="#records">Alle records en invoeren</a></section>`;
  activeerGrafieken(el);
}
