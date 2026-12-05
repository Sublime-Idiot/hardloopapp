// Profiel en instellingen. Beschikbaarheid apart aanpassen, ziek melden, testloop
// inplannen en back-up volgen in latere stappen.
import { haal, wisAlles } from '../store.js';
import { meld } from '../melding.js';
import { huidigNiveau } from '../niveau.js';
import { actievePauze } from '../planbeheer.js';
import { maakBackup, leesBackup, zetBackupTerug } from '../backup.js';
import { doelInfo } from '../doelen.js';
import { tempoLijstHtml } from './tempolijst.js';
import * as datum from '../datum.js';
import { km, tijd } from '../opmaak.js';

const ERVARING = { beginner: 'Beginner', regelmatig: 'Loopt regelmatig', ervaren: 'Ervaren' };
const DAG_KORT = { ma: 'ma', di: 'di', wo: 'wo', do: 'do', vr: 'vr', za: 'za', zo: 'zo' };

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

  el.addEventListener('click', (e) => {
    const actie = e.target.closest('button')?.dataset.actie;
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
