// Profiel en instellingen. Beschikbaarheid apart aanpassen, ziek melden, testloop
// inplannen en back-up volgen in latere stappen.
import { geldigTussendoel } from '../plan.js';
import { haal, wisAlles } from '../store.js';
import { meld } from '../melding.js';
import { huidigNiveau } from '../niveau.js';
import { actievePauze } from '../planbeheer.js';
import { maakBackup, leesBackup, zetBackupTerug } from '../backup.js';
import { doelInfo } from '../doelen.js';
import { tempoLijstHtml } from './tempolijst.js';
import * as datum from '../datum.js';
import { km, tijd } from '../opmaak.js';
import { isGekoppeld, garminStatus, koppel, ontkoppel, vergeetSleutel, haalOp, ophaalTekst } from '../garmin.js';

const ERVARING = { beginner: 'Beginner', regelmatig: 'Loopt regelmatig', ervaren: 'Ervaren' };
const DAG_KORT = { ma: 'ma', di: 'di', wo: 'wo', do: 'do', vr: 'vr', za: 'za', zo: 'zo' };

function garminHtml() {
  const g = garminStatus();
  if (isGekoppeld()) {
    const laatst = g.laatsteOphaal ? new Date(g.laatsteOphaal) : null;
    return `
    <section class="sectie">
      <h2>Garmin</h2>
      <p>Gekoppeld sinds ${datum.kort(g.sinds)}. Je loopjes komen vanzelf binnen als je de app opent.
        ${laatst ? `Laatst opgehaald: ${datum.kort(g.laatsteOphaal.slice(0, 10))} om ${laatst.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.` : ''}
        ${g.geldigTot ? `De sleutel werkt tot ${datum.kort(g.geldigTot)} ${g.geldigTot.slice(0, 4)}.` : ''}</p>
      ${g.fout === 'sleutel' ? '<p class="info">Garmin herkent je sleutel niet meer. Maak een nieuwe in Garmin Connect en vul hem hieronder in.</p>' : ''}
      <button class="knop" type="button" data-actie="garmin-ophalen">Nu ophalen</button>
      <button class="knop" type="button" data-actie="garmin-nieuw">Nieuwe sleutel invullen</button>
      <button class="knop-tekst" type="button" data-actie="garmin-ontkoppel">Ontkoppelen</button>
    </section>`;
  }
  const overJaar = datum.plusDagen(datum.vandaag(), 365);
  return `
    <section class="sectie" data-garmin>
      <h2>Garmin</h2>
      <p>Koppel je Garmin, dan komen je loopjes vanzelf binnen, met tijden per km en hartslag. Maak in Garmin Connect (Instellingen → Personal API) een sleutel en plak hem hier. De sleutel blijft op deze telefoon en gaat niet mee in een back-up.</p>
      <div class="veld"><label for="g-sleutel">Sleutel</label>
        <input id="g-sleutel" type="password" autocomplete="off" data-garmin-sleutel></div>
      <div class="veld"><label for="g-tot">Geldig tot</label>
        <input id="g-tot" type="date" value="${overJaar}" data-garmin-tot></div>
      <p class="fout" role="alert" data-garmin-fout></p>
      <button class="knop" type="button" data-actie="garmin-koppel">Koppelen</button>
    </section>`;
}

function profielHtml() {
  const p = haal('profiel');
  if (!p) {
    return `<section class="sectie"><h2>Profiel</h2><p>Nog niet ingevuld.</p>
      <button class="knop-hoofd" type="button" data-actie="profiel">Profiel invullen</button></section>`;
  }
  const doel = doelInfo(p);
  const dagen = (haal('beschikbaarheid') ?? []).filter((d) => d.kan).map((d) => `${DAG_KORT[d.dag]} ${d.minuten} min`).join(', ');
  const n = huidigNiveau();
  const prestatie = n?.prestatie;
  return `
    <section class="sectie">
      <h2>Profiel</h2>
      <div class="tempolijst">
        <div><span>Ervaring</span><b style="font-size:18px">${ERVARING[p.ervaring] ?? '–'} · ${km(p.kmPerWeek)} km/week</b></div>
        <div><span>Doel</span><b style="font-size:18px">${doel?.naam ?? '–'}${p.wedstrijdDatum ? ` · ${datum.kort(p.wedstrijdDatum)}` : ''}${p.doeltijdSec ? ` · doel ${tijd(p.doeltijdSec)}` : ''}</b></div>
        ${geldigTussendoel(p) ? `<div><span>Tussendoel</span><b style="font-size:18px">${km(p.tussendoel.afstandKm)} km · ${datum.kort(p.tussendoel.datum)}</b></div>` : ''}
        <div><span>Recente tijd</span><b style="font-size:18px">${prestatie ? `${km(prestatie.afstandKm)} km in ${tijd(prestatie.duurSec)}` : 'geen'}</b></div>
        <div><span>Kan lopen</span><b style="font-size:16px;text-align:right">${dagen || '–'}</b></div>
      </div>
      <button class="knop" type="button" data-actie="profiel">Profiel aanpassen</button>
      <button class="knop" type="button" data-actie="beschikbaarheid">Beschikbaarheid aanpassen</button>
    </section>
    ${n ? `<section class="sectie"><h2>Jouw tempo's${n.voorlopig ? ' (voorlopig)' : ''}</h2>${tempoLijstHtml(n.tempos)}</section>` : ''}`;
}

export function toonInstellingen(el) {
  const voorbeeld = haal('voorbeeld');
  el.innerHTML = `
    <button class="terug" type="button" data-actie="terug">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
      Vandaag
    </button>
    <h1 class="scherm-titel">Profiel</h1>
    ${profielHtml()}
    ${haal('profiel') ? garminHtml() : ''}
    <section class="sectie">
      <h2>Rekenhulpen</h2>
      <p>Tempo, tijd en afstand omrekenen, en een finishtijd voorspellen.</p>
      <button class="knop" type="button" data-actie="rekenhulpen">Rekenhulpen openen</button>
    </section>
    ${voorbeeld ? `
    <section class="sectie">
      <h2>Voorbeeldgegevens</h2>
      <p>De app draait nu op voorbeeldgegevens. Wis ze om met een leeg profiel te beginnen.</p>
      <button class="knop" type="button" data-actie="wis">Voorbeeldgegevens wissen</button>
    </section>` : ''}
    ${haal('profiel') ? `
    <section class="sectie">
      <h2>Bijsturen</h2>
      <p>${actievePauze() ? `Je bent ${actievePauze().soort === 'blessure' ? 'geblesseerd' : 'ziek'} gemeld; je plan staat stil.` : 'Ziek, geblesseerd of je tempo\'s opnieuw testen.'}</p>
      <button class="knop" type="button" data-actie="pauze">${actievePauze() ? 'Ik ben weer fit' : 'Ziek of geblesseerd melden'}</button>
      ${haal('profiel').doel?.type !== 'str' ? '<button class="knop" type="button" data-actie="testloop">Testloop inplannen</button>' : ''}
      <button class="knop" type="button" data-actie="records">Records</button>
    </section>` : ''}
    <section class="sectie">
      <h2>Back-up</h2>
      <p>Alles staat alleen op deze telefoon. Met een back-up bewaar je een kopie als bestand, bijvoorbeeld voor een nieuwe telefoon.
        ${haal('bijsturen')?.laatsteBackup ? `Laatste back-up: ${datum.kort(haal('bijsturen').laatsteBackup)}.` : 'Nog geen back-up gemaakt.'}</p>
      <button class="knop" type="button" data-actie="backup">Back-up maken</button>
      <button class="knop" type="button" data-actie="terugzetten">Back-up terugzetten</button>
      <input type="file" accept="application/json,.json" data-bestand hidden>
    </section>`;

  el.addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    const actie = knop?.dataset.actie;
    if (actie === 'garmin-koppel') {
      const fout = el.querySelector('[data-garmin-fout]');
      fout.textContent = '';
      knop.disabled = true;
      knop.textContent = 'Bezig…';
      try {
        await koppel(el.querySelector('[data-garmin-sleutel]').value, el.querySelector('[data-garmin-tot]').value || null);
        meld('Garmin gekoppeld');
        const r = await haalOp({ geforceerd: true }).catch(() => null);
        if (r) meld(ophaalTekst(r));
        toonInstellingen(leeg(el));
      } catch (err) {
        fout.textContent = err.message;
        knop.disabled = false;
        knop.textContent = 'Koppelen';
      }
      return;
    }
    if (actie === 'garmin-ophalen') {
      knop.disabled = true;
      knop.textContent = 'Bezig…';
      try { meld(ophaalTekst(await haalOp({ geforceerd: true }))); } catch (err) { meld(err.message); }
      toonInstellingen(leeg(el));
      return;
    }
    if (actie === 'garmin-nieuw') { vergeetSleutel(); toonInstellingen(leeg(el)); return; }
    if (actie === 'garmin-ontkoppel') {
      if (!confirm('Garmin ontkoppelen? Opgehaalde loopjes blijven staan.')) return;
      ontkoppel();
      meld('Garmin ontkoppeld');
      toonInstellingen(leeg(el));
      return;
    }
    if (actie === 'terug') location.hash = 'vandaag';
    if (actie === 'profiel') location.hash = 'start';
    if (actie === 'rekenhulpen') location.hash = 'rekenhulpen';
    if (actie === 'beschikbaarheid') location.hash = 'beschikbaarheid';
    if (actie === 'pauze') location.hash = 'pauze';
    if (actie === 'testloop') location.hash = 'testloop';
    if (actie === 'records') location.hash = 'records';
    if (actie === 'backup') { maakBackup(); meld('Back-up opgeslagen in je downloads'); toonInstellingen(leeg(el)); }
    if (actie === 'terugzetten') el.querySelector('[data-bestand]').click();
    if (actie === 'wis') {
      if (!confirm('Alle voorbeeldgegevens wissen?')) return;
      wisAlles();
      meld('Voorbeeldgegevens gewist');
      location.hash = 'vandaag';
    }
  });

  el.querySelector('[data-bestand]').addEventListener('change', async (e) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    const r = await leesBackup(bestand);
    e.target.value = '';
    if (r.fout) { alert(r.fout); return; }
    const wanneer = r.gemaakt ? ` van ${datum.kort(r.gemaakt.slice(0, 10))}` : '';
    if (!confirm(`Back-up${wanneer} terugzetten? Alles wat nu in de app staat, wordt vervangen. Dit kun je niet ongedaan maken.`)) return;
    zetBackupTerug(r.gegevens);
    meld('Back-up teruggezet');
    location.hash = 'vandaag';
  });
}

// Het scherm opnieuw tekenen in een vers vlak (zodat klik-koppelingen niet dubbel komen)
function leeg(el) {
  const nieuw = el.cloneNode(false);
  el.replaceWith(nieuw);
  return nieuw;
}
