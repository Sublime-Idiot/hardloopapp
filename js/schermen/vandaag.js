// Vandaag-scherm: training van vandaag (of rustdag + eerstvolgende training),
// drempeltempo, voorspelde finishtijd en de balkjes van deze week.
import { haal, isLeeg } from '../store.js';
import { loopjesTussen } from '../loopjes.js';
import { laadVoorbeeld } from '../voorbeeld.js';
import { meld } from '../melding.js';
import { huidigNiveau } from '../niveau.js';
import {
  werkPlanBij, pasAan, kanAanpassen, meldingen, verbergMelding, gemistVoorstellen,
  verplaatsGemist, laatVervallen, teZwaar, handelTeZwaarAf, actievePauze, weerFit,
} from '../planbeheer.js';
import { afbreekbaar, maatHtml, maatTekst, blokkenHtml, duur, doelRegel } from './trainingweergave.js';
import * as datum from '../datum.js';
import { zoekActiviteit, naamVanActiviteit, VERVANGBAAR } from '../activiteiten.js';
import { tempo, tijd, km } from '../opmaak.js';
import { maakBackup, backupHerinneringNodig, stelBackupHerinneringUit } from '../backup.js';

const INSTELLINGEN_ICOON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5"/></svg>`;

const alleTrainingen = (plan) => plan.weken.flatMap((w) => w.trainingen);
const weekVan = (plan, dag) => plan.weken.find((w) => dag >= w.start && dag <= datum.plusDagen(w.start, 6));
const isLoop = (t) => t.type !== 'kracht';

function trainingHtml(t, niveau, ookKracht) {
  const label = t.status === 'gedaan'
    ? '<p class="label-gedempt">Voltooid</p>'
    : t.sleutel ? '<p class="label-roze">Sleuteltraining</p>' : '<p class="label-gedempt">Training</p>';
  const knoppen = t.status === 'gedaan' ? '' : `
    <div class="knoppen">
      <a class="knop" href="#training/${t.id}/verschuiven">Verschuiven</a>
      ${kanAanpassen(t, -1)
        ? `<button class="knop" type="button" data-actie="lichter" data-id="${t.id}">Lichter maken</button>`
        : `<a class="knop" href="#training/${t.id}">Details</a>`}
    </div>`;
  return `
    <a class="training-link" href="#training/${t.id}">
      ${label}
      <h2 class="training-naam">${afbreekbaar(t.titel)}</h2>
      <p class="training-maat">${maatHtml(t, niveau)}</p>
    </a>
    ${blokkenHtml(t, niveau)}
    ${knoppen}
    ${isLoop(t) ? (t.status === 'gedaan'
      ? (t.activiteitId
        ? `<a class="ook-vandaag" href="#activiteit/${t.activiteitId}">Vervangen door ${naamVanActiviteit(zoekActiviteit(t.activiteitId) ?? {}).toLowerCase()}</a>`
        : `<a class="ook-vandaag" href="#loopje/${t.loopjeId}">Bekijk je loopje</a>`)
      : `<a class="ook-vandaag" href="#loopje-nieuw/${t.datum}/${t.id}">Gelopen? <span class="roze">Voer je loopje in</span></a>`
        + (VERVANGBAAR.has(t.type) ? `<a class="ook-vandaag" href="#activiteit-nieuw/${t.datum}/${t.id}">Iets anders gedaan? <span class="roze">Bijv. een dansles</span></a>` : '')) : ''}
    ${ookKracht ? `<a class="ook-vandaag" href="#training/${ookKracht.id}">Ook vandaag: krachttraining · ± ${duur(ookKracht, niveau)} min</a>` : ''}`;
}

function rustdagHtml(volgende, niveau) {
  const volgendeHtml = volgende ? `
    <a class="rustdag-volgende" href="#training/${volgende.id}">
      <p>Volgende training · ${datum.dagKort(volgende.datum)}</p>
      <p class="naam">${volgende.titel}</p>
      <p class="sub">${maatTekst(volgende, niveau)}${volgende.sleutel ? ' · <span style="color:var(--roze)">sleuteltraining</span>' : ''}</p>
    </a>` : '';
  return `
    <div>
      <p class="label-gedempt">Vandaag</p>
      <h2 class="training-naam">Rustdag</h2>
    </div>
    ${volgendeHtml}`;
}

function niveauHtml(profiel, niveau) {
  if (profiel?.doel?.type === 'str') return '';
  if (!niveau) return `<div class="info">Nog geen tempo's: je eerstvolgende sleuteltraining is een <b>testloop</b>.</div>`;
  const doelLabel = `${niveau.doel?.naam ?? 'Voorspelling'}${profiel.wedstrijdDatum ? ` · ${datum.kort(profiel.wedstrijdDatum)}` : ''}`;
  return `
    <div class="tegels">
      <div class="tegel"><p>Drempeltempo${niveau.voorlopig ? ' · voorlopig' : ''}</p><p class="getal">${tempo(niveau.tempos.drempel)}</p></div>
      <div class="tegel"><p>${doelLabel}</p><p class="getal">${niveau.voorspellingSec ? tijd(niveau.voorspellingSec) : '–'}</p>${doelRegel(niveau)}</div>
    </div>`;
}

function weekHtml(plan, dag, niveau) {
  const week = weekVan(plan, dag);
  if (!week) return '';
  const zondag = datum.plusDagen(week.start, 6);
  const actief = week.trainingen.filter((t) => t.status !== 'vervallen');
  const lopen = actief.filter(isLoop);
  const isStr = plan.doel?.type === 'str';
  // Hoogte van een balkje: km, of minuten bij Start to Run
  const omvang = (t) => (isStr ? duur(t, niveau) : t.afstandKm);
  const max = Math.max(...lopen.map(omvang), 1);

  const balkjes = [];
  const letters = [];
  for (let i = 0; i < 7; i++) {
    const d = datum.plusDagen(week.start, i);
    const opDag = actief.filter((x) => x.datum === d);
    const t = opDag.find(isLoop) ?? opDag[0];
    const isVandaag = d === dag;
    if (!t) balkjes.push('<div class="leeg"></div>');
    else {
      const hoogte = isLoop(t) ? Math.max(12, Math.round((omvang(t) / max) * 70)) : 12;
      balkjes.push(`<div class="${isVandaag ? 'vandaag' : 'gepland'}" style="height:${hoogte}px" title="${t.titel}"></div>`);
    }
    letters.push(`<span class="${isVandaag ? 'vandaag' : ''}">${datum.WEEKLETTERS[i]}</span>`);
  }

  const kop = isStr
    ? `<span><b>${lopen.filter((t) => t.status === 'gedaan').length}</b> / ${lopen.length} trainingen</span>`
    : `<span><b>${km(loopjesTussen(week.start, zondag).reduce((s, l) => s + l.afstandKm, 0))}</b> / ${km(lopen.reduce((s, t) => s + t.afstandKm, 0))} km</span>`;

  // Hele blok is aantikbaar en opent het weekoverzicht
  return `
    <a class="week week-link" href="#week" aria-label="Weekoverzicht openen">
      <div class="kop"><span>Deze week ›</span>${kop}</div>
      <div class="balkjes">${balkjes.join('')}</div>
      <div class="dagen">${letters.join('')}</div>
    </a>`;
}

function welkomHtml() {
  return `
    <div class="leeg-scherm">
      <h1>Welkom</h1>
      <p>Vertel in een paar stappen hoeveel je loopt, waar je voor traint en wanneer je kunt. Daarop baseert de app je tempo's en je plan.</p>
      <button class="knop-hoofd" type="button" data-actie="start">Profiel invullen</button>
      <p>Eerst rondkijken? Probeer de app met voorbeeldgegevens. Je kunt ze later wissen via Profiel.</p>
      <button class="knop" type="button" data-actie="voorbeeld" style="flex:none">Probeer met voorbeeldgegevens</button>
    </div>`;
}

export function toonVandaag(el) {
  const kopregel = (weekTekst) => `
    <div class="kopregel">
      <span>${datum.lang(datum.vandaag())}</span>
      <span class="rechts">${weekTekst ?? ''}<a class="icoonknop" href="#instellingen" aria-label="Profiel en instellingen">${INSTELLINGEN_ICOON}</a></span>
    </div>`;

  const plan = haal('plan');
  const profiel = haal('profiel');
  if (isLeeg() || !profiel) {
    el.innerHTML = kopregel() + welkomHtml();
    el.querySelector('[data-actie="start"]').addEventListener('click', () => { location.hash = 'start'; });
    el.querySelector('[data-actie="voorbeeld"]').addEventListener('click', () => {
      laadVoorbeeld();
      meld('Voorbeeldgegevens geladen');
      toonVandaag(el);
    });
    return;
  }
  if (!plan) {
    el.innerHTML = `${kopregel()}
      <div><p class="label-gedempt">Profiel staat</p><h2 class="training-naam">Nog geen plan</h2></div>
      <button class="knop-hoofd" type="button" data-actie="maak">Maak mijn plan</button>`;
    el.querySelector('[data-actie="maak"]').addEventListener('click', () => { werkPlanBij(); toonVandaag(el); });
    return;
  }

  const niveau = huidigNiveau();
  const dag = datum.vandaag();
  const week = weekVan(plan, dag);
  const trainingen = alleTrainingen(plan).filter((t) => t.status !== 'vervallen');
  const vandaagLopen = trainingen.filter((t) => t.datum === dag);
  const vandaagT = vandaagLopen.find(isLoop) ?? vandaagLopen[0];
  const ookKracht = vandaagT && isLoop(vandaagT) ? vandaagLopen.find((t) => t.type === 'kracht') : null;
  const volgende = trainingen.find((t) => t.datum > dag && t.status === 'gepland');
  const pauze = actievePauze();

  let hoofd;
  if (pauze) hoofd = pauzeHtml(pauze);
  else if (vandaagT) hoofd = trainingHtml(vandaagT, niveau, ookKracht);
  else if (volgende || week) hoofd = rustdagHtml(volgende, niveau);
  else hoofd = `<div><p class="label-gedempt">Plan</p><h2 class="training-naam">Afgerond</h2></div>`;

  el.innerHTML = `
    ${kopregel(week ? `Week ${week.nr}/${plan.weken.length}` : '')}
    ${berichtenHtml()}
    ${hoofd}
    ${niveauHtml(profiel, niveau)}
    ${weekHtml(plan, dag, niveau)}`;

  const opnieuw = () => toonVandaag(el);
  const bij = (sel, fn) => el.querySelectorAll(sel).forEach((k) => k.addEventListener('click', () => { fn(k.dataset); opnieuw(); }));
  bij('[data-actie="lichter"]', (d) => { pasAan(d.id, -1); meld('Training lichter gemaakt'); });
  bij('[data-melding]', (d) => verbergMelding(d.melding));
  bij('[data-verplaats]', (d) => { verplaatsGemist(d.verplaats, d.naar); meld(`Verplaatst naar ${datum.dagKort(d.naar)}`); });
  bij('[data-vervalt]', (d) => { laatVervallen(d.vervalt); meld('Training vervalt'); });
  bij('[data-zwaar]', (d) => {
    handelTeZwaarAf(teZwaar(), d.zwaar === 'ja');
    meld(d.zwaar === 'ja' ? 'Komende 7 dagen lichter gemaakt' : 'Plan blijft zoals het is');
  });
  bij('[data-actie="fit"]', () => weerFit()); // zet zelf een melding met hoe ze weer opbouwt
  bij('[data-backup="maak"]', () => { maakBackup(); meld('Back-up opgeslagen in je downloads'); });
  bij('[data-backup="later"]', () => stelBackupHerinneringUit());
}

// Meldingen en voorstellen bovenaan
function berichtenHtml() {
  const delen = [];
  for (const m of meldingen()) {
    delen.push(`<div class="voorstel"><p>${m.tekst}</p><button class="knop-tekst" type="button" data-melding="${m.id}">Oké</button></div>`);
  }
  for (const { training: t, naar } of gemistVoorstellen()) {
    const wat = `Je ${t.titel.toLowerCase()} van ${datum.dagKort(t.datum)} is niet gelopen.`;
    delen.push(naar
      ? `<div class="voorstel"><p>${wat} Inhalen op <b>${datum.dagKort(naar)}</b>? Dan zit er genoeg rust tot je volgende zware training. Een rustige loop op die dag vervalt.</p>
          <div class="knoppen"><button class="knop" type="button" data-verplaats="${t.id}" data-naar="${naar}">Verplaatsen</button><button class="knop" type="button" data-vervalt="${t.id}">Laat vervallen</button></div></div>`
      : `<div class="voorstel"><p>${wat} Inhalen past niet: binnen 3 dagen is er geen dag met genoeg tijd en rust tot je volgende zware training. Hij vervalt; trainingen stapelen helpt niet.</p>
          <button class="knop-tekst" type="button" data-vervalt="${t.id}">Begrepen</button></div>`);
  }
  const zwaar = teZwaar();
  if (zwaar) {
    const fb = haal('feedback') ?? [];
    const cijfers = zwaar.loopjes.map((l) => fb.find((f) => f.loopjeId === l.id)?.zwaarte).join(' en ');
    delen.push(`<div class="voorstel"><p>Je laatste twee trainingen voelden zwaarder dan verwacht (${cijfers} van 10). Zal ik de komende 7 dagen ±20% lichter maken?</p>
      <div class="knoppen"><button class="knop" type="button" data-zwaar="ja">Ja, lichter</button><button class="knop" type="button" data-zwaar="nee">Nee, laat staan</button></div></div>`);
  }
  if (backupHerinneringNodig()) {
    const laatste = haal('bijsturen')?.laatsteBackup;
    delen.push(`<div class="voorstel"><p>${laatste ? `Je laatste back-up is van ${datum.kort(laatste)}.` : 'Je hebt nog geen back-up gemaakt.'} Alles staat alleen op deze telefoon; met een back-up raak je niets kwijt als er iets met je telefoon gebeurt.</p>
      <div class="knoppen"><button class="knop" type="button" data-backup="maak">Back-up maken</button><button class="knop" type="button" data-backup="later">Later</button></div></div>`);
  }
  return delen.join('');
}

function pauzeHtml(p) {
  const woord = p.soort === 'blessure' ? 'Geblesseerd' : 'Ziek';
  return `
    <div>
      <p class="label-gedempt">Sinds ${datum.dagKort(p.van)}</p>
      <h2 class="training-naam">${woord}</h2>
    </div>
    <p class="toelichting">Je plan staat stil. Trainingen in deze periode vervallen; inhalen is niet nodig. Als je weer fit bent, bouw je rustig op.</p>
    ${p.soort === 'blessure' ? '<div class="info">Houden de klachten aan, of wordt het erger? Laat je adviseren door een arts of fysiotherapeut.</div>' : ''}
    <button class="knop-hoofd" type="button" data-actie="fit">Ik ben weer fit</button>`;
}
