// Onboarding: profiel invullen in een paar stappen. Ook gebruikt om het profiel aan te passen.
import { haal, zet } from '../store.js';
import { DOELEN, MAX_EIGEN_KM, PRESTATIE_AFSTANDEN } from '../doelen.js';
import { niveauUit, MAX_LEEFTIJD_DAGEN } from '../niveau.js';
import { leesTijd, leesKm, tijd, tempo, km } from '../opmaak.js';
import { tempoLijstHtml } from './tempolijst.js';
import * as datum from '../datum.js';
import { meld } from '../melding.js';
import { REGELS } from '../plan.js';
import { werkPlanBij } from '../planbeheer.js';
import { doelRegel } from './trainingweergave.js';

const DAGNAMEN = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag', za: 'Zaterdag', zo: 'Zondag' };
const STANDAARD_WEEK = [
  { dag: 'ma', kan: false, minuten: 45 }, { dag: 'di', kan: true, minuten: 60 },
  { dag: 'wo', kan: false, minuten: 45 }, { dag: 'do', kan: true, minuten: 45 },
  { dag: 'vr', kan: false, minuten: 45 }, { dag: 'za', kan: true, minuten: 90 },
  { dag: 'zo', kan: false, minuten: 45 },
];
const ERVARING = [
  { id: 'beginner', naam: 'Beginner', uitleg: 'Ik loop (bijna) niet, of pas een paar weken' },
  { id: 'regelmatig', naam: 'Loop regelmatig', uitleg: 'Ik loop al een tijdje, een paar keer per week' },
  { id: 'ervaren', naam: 'Ervaren', uitleg: 'Ik loop al jaren en heb wedstrijden gelopen' },
];

// Concept: wat ze invult, pas bewaard bij de laatste stap
function beginConcept() {
  const p = haal('profiel');
  const opgegeven = (haal('testen') ?? []).filter((t) => t.soort === 'opgegeven').at(-1);
  const afstandKeuze = opgegeven
    ? (PRESTATIE_AFSTANDEN.find((a) => a.afstandKm === opgegeven.afstandKm)?.id ?? 'anders')
    : '5k';
  return {
    ervaring: p?.ervaring ?? null,
    kmPerWeek: p?.kmPerWeek != null ? String(p.kmPerWeek) : '',
    doel: p?.doel?.type ?? null,
    eigenKm: p?.doel?.type === 'eigen' ? km(p.doel.afstandKm) : '',
    wedstrijdDatum: p?.wedstrijdDatum ?? '',
    langsteLoop: p?.langsteLoopKm ? km(p.langsteLoopKm) : '',
    langsteLoopWas: p?.langsteLoopKm ? { km: p.langsteLoopKm, op: p.langsteLoopOp } : null,
    metTussendoel: !!p?.tussendoel,
    tussenKm: p?.tussendoel ? km(p.tussendoel.afstandKm) : '',
    tussenDatum: p?.tussendoel?.datum ?? '',
    tussenVoluit: !!p?.tussendoel?.voluit,
    doeltijd: p?.doeltijdSec ? tijd(p.doeltijdSec) : '',
    geenPrestatie: p ? !opgegeven : false,
    afstandKeuze,
    andereKm: afstandKeuze === 'anders' && opgegeven ? km(opgegeven.afstandKm) : '',
    prestatieTijd: opgegeven ? tijd(opgegeven.duurSec) : '',
    prestatieDatum: opgegeven?.datum ?? '',
    week: (haal('beschikbaarheid') ?? STANDAARD_WEEK).map((d) => ({ ...d })),
  };
}

function prestatieUitConcept(c) {
  if (c.doel === 'str' || c.geenPrestatie) return null;
  const afstandKm = c.afstandKeuze === 'anders'
    ? leesKm(c.andereKm)
    : PRESTATIE_AFSTANDEN.find((a) => a.id === c.afstandKeuze).afstandKm;
  const duurSec = leesTijd(c.prestatieTijd);
  if (!afstandKm || !duurSec || !c.prestatieDatum) return null;
  return { datum: c.prestatieDatum, afstandKm, duurSec, soort: 'opgegeven', bron: 'handmatig' };
}

// Een eerder bewaarde testloop of wedstrijd (niet uit de onboarding) blijft gelden
function eerdereTest() {
  return (haal('testen') ?? []).filter((t) => t.soort !== 'opgegeven')
    .sort((a, b) => b.datum.localeCompare(a.datum))[0] ?? null;
}

// De prestatie waarop de tempo's gebaseerd worden: de nieuwste van ingevuld en eerder bewaard
function geldendePrestatie(c) {
  if (c.doel === 'str') return null;
  const kandidaten = [prestatieUitConcept(c), eerdereTest()].filter(Boolean);
  return kandidaten.sort((a, b) => b.datum.localeCompare(a.datum))[0] ?? null;
}

function profielUitConcept(c, prestatie) {
  const niveau = niveauUit(prestatie, { doel: { type: c.doel } });
  return {
    ervaring: c.ervaring,
    kmPerWeek: Number(String(c.kmPerWeek).replace(',', '.')) || 0,
    doel: { type: c.doel, afstandKm: c.doel === 'eigen' ? leesKm(c.eigenKm) : DOELEN.find((d) => d.id === c.doel).afstandKm },
    wedstrijdDatum: c.doel === 'str' ? null : c.wedstrijdDatum,
    // Optionele doeltijd: geeft doeltempo-blokken in de specifieke fase (zie BESLISSINGEN.md)
    doeltijdSec: c.doel === 'str' ? null : (leesTijd(c.doeltijd) || null),
    // Tussendoel onderweg naar het hoofddoel (zie BESLISSINGEN.md)
    tussendoel: c.doel !== 'str' && c.metTussendoel
      ? { afstandKm: leesKm(c.tussenKm), datum: c.tussenDatum, voluit: c.tussenVoluit } : null,
    // Langste loop van de afgelopen weken: startpunt voor de lange duurlopen. Ongewijzigd = oude datum houden.
    langsteLoopKm: leesKm(c.langsteLoop) || null,
    langsteLoopOp: !leesKm(c.langsteLoop) ? null
      : (c.langsteLoopWas?.km === leesKm(c.langsteLoop) ? c.langsteLoopWas.op : datum.vandaag()),
    // Geen of te oude prestatie: het plan (stap 3) begint met een testloop
    startMetTestloop: c.doel !== 'str' && (!niveau || niveau.voorlopig),
  };
}

const keuzeKnop = (actie, waarde, gekozen, naam, uitleg = '') =>
  `<button type="button" class="keuze" data-${actie}="${waarde}" aria-pressed="${gekozen}">${naam}${uitleg ? `<small>${uitleg}</small>` : ''}</button>`;

// Elke stap: tonen, eventueel overslaan, en controleren (geeft foutmelding of '')
const STAPPEN = [
  {
    id: 'ervaring',
    toon: (c) => `
      <h1 class="vraag">Hoeveel loop je nu?</h1>
      <div class="keuzes">${ERVARING.map((e) => keuzeKnop('ervaring', e.id, c.ervaring === e.id, e.naam, e.uitleg)).join('')}</div>
      <div class="veld">
        <label for="km-week">Hoeveel km loop je nu gemiddeld per week?</label>
        <input id="km-week" data-veld="kmPerWeek" inputmode="decimal" placeholder="bijv. 15" value="${c.kmPerWeek}">
      </div>
      <div class="veld">
        <label for="langste-loop">Langste loop van de afgelopen 4 weken, in km (optioneel)</label>
        <input id="langste-loop" data-veld="langsteLoop" inputmode="decimal" placeholder="bijv. 9" value="${c.langsteLoop}">
      </div>`,
    controleer: (c) => {
      if (!c.ervaring) return 'Kies je ervaring.';
      const n = Number(String(c.kmPerWeek).replace(',', '.'));
      if (c.kmPerWeek === '' || !Number.isFinite(n) || n < 0 || n > 250) return 'Vul je km per week in (0 mag ook).';
      if (c.langsteLoop.trim() && !(leesKm(c.langsteLoop) > 0 && leesKm(c.langsteLoop) <= 60)) return 'Vul je langste loop in km in, bijvoorbeeld 9.';
      return '';
    },
  },
  {
    id: 'doel',
    toon: (c) => `
      <h1 class="vraag">Waar train je voor?</h1>
      <div class="keuzes">${DOELEN.map((d) => keuzeKnop('doel', d.id, c.doel === d.id, d.naam)).join('')}</div>
      ${c.doel === 'eigen' ? `
        <div class="veld">
          <label for="eigen-km">Afstand in km (maximaal ${MAX_EIGEN_KM})</label>
          <input id="eigen-km" data-veld="eigenKm" inputmode="decimal" placeholder="bijv. 15" value="${c.eigenKm}">
        </div>` : ''}
      ${c.doel === 'str' ? `<p class="toelichting">Je krijgt een vast schema van wandelen en hardlopen dat elke week wat langer hardloopt. Een wedstrijddatum is niet nodig.</p>` : ''}`,
    controleer: (c) => {
      if (!c.doel) return 'Kies een doel.';
      if (c.doel === 'eigen') {
        const n = leesKm(c.eigenKm);
        if (!n || n > MAX_EIGEN_KM) return `Vul een afstand in tussen 1 en ${MAX_EIGEN_KM} km.`;
      }
      return '';
    },
  },
  {
    id: 'datum',
    overslaan: (c) => c.doel === 'str',
    toon: (c) => `
      <h1 class="vraag">Wanneer is de wedstrijd?</h1>
      <div class="veld">
        <label for="wedstrijd">Datum</label>
        <input id="wedstrijd" type="date" data-veld="wedstrijdDatum" min="${datum.plusDagen(datum.vandaag(), 1)}" value="${c.wedstrijdDatum}">
      </div>
      <p class="toelichting">Geen echte wedstrijd? Kies de dag waarop je de afstand wilt kunnen lopen.</p>
      <div class="veld">
        <label for="doeltijd">Doeltijd (optioneel, u:mm:ss)</label>
        <input id="doeltijd" data-veld="doeltijd" inputmode="numeric" placeholder="bijv. 1:55:00" value="${c.doeltijd}">
      </div>
      <p class="toelichting">Met een doeltijd komen er in de laatste weken stukken op je doeltempo in je trainingen. Je andere tempo's blijven op je huidige niveau.</p>`,
    controleer: (c) => {
      if (!c.wedstrijdDatum || c.wedstrijdDatum <= datum.vandaag()) return 'Kies een datum in de toekomst.';
      if (c.doeltijd.trim()) {
        const sec = leesTijd(c.doeltijd);
        const afstand = c.doel === 'eigen' ? leesKm(c.eigenKm) : DOELEN.find((d) => d.id === c.doel)?.afstandKm;
        if (!sec || !afstand || sec / afstand < 150 || sec / afstand > 900) return 'Deze doeltijd past niet bij de afstand. Bijvoorbeeld 1:55:00 voor een halve marathon.';
      }
      return '';
    },
  },
  {
    id: 'tussendoel',
    overslaan: (c) => c.doel === 'str',
    toon: (c) => `
      <h1 class="vraag">Loop je eerst nog iets anders?</h1>
      <p class="toelichting">Bijvoorbeeld een kortere loop op weg naar je doel. Die telt mee in je plan.</p>
      <div class="chips">
        ${keuzeKnop('tussen', 'nee', !c.metTussendoel, 'Nee')}
        ${keuzeKnop('tussen', 'ja', c.metTussendoel, 'Ja, een tussendoel')}
      </div>
      ${c.metTussendoel ? `
        <div class="velden-rij">
          <div class="veld"><label for="tussen-km">Afstand in km</label>
            <input id="tussen-km" data-veld="tussenKm" inputmode="decimal" placeholder="bijv. 16" value="${c.tussenKm}"></div>
          <div class="veld"><label for="tussen-datum">Datum</label>
            <input id="tussen-datum" type="date" data-veld="tussenDatum" min="${datum.plusDagen(datum.vandaag(), 1)}" value="${c.tussenDatum}"></div>
        </div>
        <div class="keuzes">
          ${keuzeKnop('voluit', 'nee', !c.tussenVoluit, 'Als training', 'Rustig tempo. Je herstelt snel en bouwt daarna door.')}
          ${keuzeKnop('voluit', 'ja', c.tussenVoluit, 'Voluit', 'Als wedstrijd. Je krijgt daarna een week zonder zware training.')}
        </div>` : ''}`,
    controleer: (c) => {
      if (!c.metTussendoel) return '';
      const afstand = leesKm(c.tussenKm);
      const doelAfstand = c.doel === 'eigen' ? leesKm(c.eigenKm) : DOELEN.find((d) => d.id === c.doel).afstandKm;
      if (!afstand || afstand > doelAfstand) return 'Vul een afstand in die niet langer is dan je doel.';
      if (!c.tussenDatum || c.tussenDatum <= datum.vandaag()) return 'Kies een datum in de toekomst, of kies Nee.';
      if (datum.dagenTussen(c.tussenDatum, c.wedstrijdDatum) < REGELS.tussendoelMinDagen) return 'Kies een datum minstens 2 weken voor je wedstrijd.';
      return '';
    },
  },
  {
    id: 'prestatie',
    overslaan: (c) => c.doel === 'str',
    toon: (c) => `
      <h1 class="vraag">Een recente tijd?</h1>
      <p class="toelichting">Een wedstrijd of een loopje waarin je alles gaf. Daarop baseren we je tempo's.</p>
      ${c.geenPrestatie ? `
        ${eerdereTest()
          ? `<div class="info">Je laatste testloop blijft gelden: <b>${km(eerdereTest().afstandKm)} km in ${tijd(eerdereTest().duurSec)}</b> op ${datum.kort(eerdereTest().datum)}.</div>`
          : `<div class="info">Geen probleem. Je <b>eerste training wordt een testloop</b>: 5 km zo hard als verantwoord gaat, na een warming-up. Daarna kent de app je tempo's.</div>`}
        <button type="button" class="knop-tekst" data-geen="nee">Toch een tijd invullen</button>` : `
        <div class="veld"><span class="label">Afstand</span>
          <div class="chips">${PRESTATIE_AFSTANDEN.map((a) => keuzeKnop('afstand', a.id, c.afstandKeuze === a.id, a.naam)).join('')}</div>
        </div>
        ${c.afstandKeuze === 'anders' ? `
          <div class="veld"><label for="andere-km">Afstand in km</label>
            <input id="andere-km" data-veld="andereKm" inputmode="decimal" placeholder="bijv. 8" value="${c.andereKm}"></div>` : ''}
        <div class="velden-rij">
          <div class="veld"><label for="p-tijd">Tijd (u:mm:ss of mm:ss)</label>
            <input id="p-tijd" data-veld="prestatieTijd" inputmode="numeric" placeholder="bijv. 27:30" value="${c.prestatieTijd}"></div>
          <div class="veld"><label for="p-datum">Wanneer</label>
            <input id="p-datum" type="date" data-veld="prestatieDatum" max="${datum.vandaag()}" value="${c.prestatieDatum}"></div>
        </div>
        <p class="toelichting" data-uitkomst></p>
        <button type="button" class="knop-tekst" data-geen="ja">Heb ik niet</button>`}`,
    // Live terugkoppeling onder de velden
    bijInvoer: (c, el) => {
      const uit = el.querySelector('[data-uitkomst]');
      if (!uit) return;
      const p = prestatieUitConcept(c);
      if (!p) { uit.textContent = ''; return; }
      const n = niveauUit(p, { doel: { type: '5k' } });
      uit.textContent = n.voorlopig
        ? `Deze tijd is ouder dan ${MAX_LEEFTIJD_DAGEN / 7} weken. We gebruiken hem als voorlopige schatting en je eerste sleuteltraining wordt een testloop.`
        : `Daarmee is je drempeltempo ongeveer ${tempo(n.tempos.drempel)} /km.`;
    },
    controleer: (c) => {
      if (c.geenPrestatie) return '';
      if (c.afstandKeuze === 'anders' && !leesKm(c.andereKm)) return 'Vul de afstand in.';
      if (!leesTijd(c.prestatieTijd)) return 'Vul de tijd in, bijvoorbeeld 27:30 of 1:02:15.';
      if (!c.prestatieDatum || c.prestatieDatum > datum.vandaag()) return 'Kies wanneer je dit liep.';
      const p = prestatieUitConcept(c);
      const tempoPerKm = p.duurSec / p.afstandKm;
      if (tempoPerKm < 150 || tempoPerKm > 900) return 'Deze tijd lijkt niet te kloppen bij de afstand. Kijk hem nog even na.';
      return '';
    },
  },
  {
    id: 'week',
    toon: (c) => `
      <h1 class="vraag">Wanneer kun je lopen?</h1>
      <p class="toelichting">Tik op de dagen dat je kunt, en hoeveel minuten je dan hebt.</p>
      <div class="keuzes">${c.week.map((d, i) => `
        <div class="dagrij">
          <button type="button" class="keuze" data-dag="${i}" aria-pressed="${d.kan}">${DAGNAMEN[d.dag]}<small>${d.kan ? 'kan' : 'kan niet'}</small></button>
          <input aria-label="Minuten op ${DAGNAMEN[d.dag].toLowerCase()}" data-minuten="${i}" inputmode="numeric" value="${d.minuten}" ${d.kan ? '' : 'disabled'}>
        </div>`).join('')}
      </div>
      <p class="toelichting">Rechts: minuten per dag.</p>`,
    controleer: (c) => {
      const dagen = c.week.filter((d) => d.kan);
      if (dagen.length < 2) return 'Kies minstens 2 dagen.';
      if (dagen.some((d) => !(d.minuten >= 15 && d.minuten <= 300))) return 'Minuten per dag: tussen 15 en 300.';
      return '';
    },
  },
  {
    id: 'overzicht',
    toon: (c) => {
      const prestatie = geldendePrestatie(c);
      const profiel = profielUitConcept(c, prestatie);
      const n = niveauUit(prestatie, profiel);
      let inhoud;
      if (c.doel === 'str') {
        inhoud = `<div class="info">Je loopt in het begin <b>rustig: zo dat je nog kunt praten</b>. Tempo's per km komen later, na je eerste testloop.</div>`;
      } else if (!n) {
        inhoud = `<div class="info">Je eerste training is een <b>testloop</b>. Daarna berekent de app je tempo's en je voorspelde finishtijd.</div>`;
      } else {
        inhoud = `
          ${n.voorlopig ? `<div class="info">Voorlopige schatting: je tijd is ouder dan ${MAX_LEEFTIJD_DAGEN / 7} weken. Je eerste sleuteltraining wordt een testloop.</div>` : ''}
          <div class="tegels">
            <div class="tegel"><p>Drempeltempo</p><p class="getal">${tempo(n.tempos.drempel)}</p></div>
            <div class="tegel"><p>${n.doel?.naam ?? 'Doel'} · voorspeld</p><p class="getal">${tijd(n.voorspellingSec)}</p>${doelRegel(n)}</div>
          </div>
          ${tempoLijstHtml(n.tempos)}`;
      }
      return `<h1 class="vraag">Je startpunt</h1>${inhoud}`;
    },
    controleer: () => '',
  },
];

export function toonOnboarding(el) {
  const c = beginConcept();
  let index = 0;

  const zichtbaar = () => STAPPEN.filter((s) => !s.overslaan?.(c));

  function teken() {
    const stappen = zichtbaar();
    const stap = stappen[index];
    const laatste = index === stappen.length - 1;
    el.innerHTML = `
      <div class="voortgangsbalk">${stappen.map((_, i) => `<div class="${i <= index ? 'af' : ''}"></div>`).join('')}</div>
      <p class="stap-label">Stap ${index + 1} van ${stappen.length}</p>
      ${stap.toon(c)}
      <p class="fout" role="alert"></p>
      <div class="onderaan">
        ${index > 0 || haal('profiel') ? '<button type="button" class="knop" data-nav="terug">Terug</button>' : ''}
        <button type="button" class="knop-hoofd" data-nav="verder">${laatste ? 'Opslaan' : 'Volgende'}</button>
      </div>`;
    stap.bijInvoer?.(c, el);
  }

  function bewaar() {
    const prestatie = prestatieUitConcept(c);
    const profiel = profielUitConcept(c, geldendePrestatie(c));
    const testen = (haal('testen') ?? []).filter((t) => t.soort !== 'opgegeven');
    if (prestatie) testen.push(prestatie);
    zet('testen', testen);
    zet('beschikbaarheid', c.week.map((d) => ({ dag: d.dag, kan: d.kan, minuten: Number(d.minuten) || 0 })));
    zet('profiel', { ...(haal('profiel') ?? {}), ...profiel });
    // Nieuw doel of nieuwe datum: nieuw plan; anders bijwerken vanaf vandaag
    werkPlanBij();
    meld('Profiel opgeslagen, plan bijgewerkt');
    location.hash = 'vandaag';
  }

  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    const d = knop.dataset;
    if (d.ervaring) c.ervaring = d.ervaring;
    else if (d.doel) c.doel = d.doel;
    else if (d.afstand) c.afstandKeuze = d.afstand;
    else if (d.tussen) c.metTussendoel = d.tussen === 'ja';
    else if (d.voluit) c.tussenVoluit = d.voluit === 'ja';
    else if (d.geen) c.geenPrestatie = d.geen === 'ja';
    else if (d.dag) c.week[d.dag].kan = !c.week[d.dag].kan;
    else if (d.nav === 'terug') {
      if (index === 0) { location.hash = 'instellingen'; return; }
      index -= 1;
    } else if (d.nav === 'verder') {
      const fout = zichtbaar()[index].controleer(c);
      if (fout) { el.querySelector('.fout').textContent = fout; return; }
      if (index === zichtbaar().length - 1) { bewaar(); return; }
      index += 1;
      window.scrollTo(0, 0);
    }
    teken();
  });

  el.addEventListener('input', (e) => {
    const veld = e.target.dataset;
    if (veld.veld) c[veld.veld] = e.target.value;
    else if (veld.minuten) c.week[veld.minuten].minuten = Number(e.target.value);
    el.querySelector('.fout').textContent = '';
    zichtbaar()[index].bijInvoer?.(c, el);
  });

  teken();
}
