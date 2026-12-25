// Startpunt: kiest het scherm op basis van het adres (#vandaag, #plan, ...) en
// regelt de navigatie onderin.
import { toonVandaag } from './schermen/vandaag.js';
import { toonInstellingen } from './schermen/instellingen.js';
import { toonOnboarding } from './schermen/onboarding.js';
import { toonRekenhulpen } from './schermen/rekenhulpen.js';
import { toonVoortgang } from './schermen/voortgang.js';
import { toonWeek } from './schermen/week.js';
import { toonWeekAanpassen } from './schermen/weekaanpassen.js';
import { toonPlan } from './schermen/plan.js';
import { toonTraining } from './schermen/training.js';
import { toonBeschikbaarheid } from './schermen/beschikbaarheid.js';
import { toonLoopjes } from './schermen/loopjes.js';
import { toonLoopje } from './schermen/loopje.js';
import { toonLoopjeNieuw } from './schermen/loopjenieuw.js';
import { toonActiviteitNieuw, toonActiviteit } from './schermen/activiteit.js';
import { haalOp, ophaalTekst, controleerVerloop, isGekoppeld } from './garmin.js';
import { werkOudPlanBij } from './planbeheer.js';
import { meld } from './melding.js';
import { toonPauze, toonTestloopInplannen, toonRecords } from './schermen/bijsturen.js';

// Adres #naam of #naam/extra/extra (bijv. #training/t123/verschuiven)
const SCHERMEN = {
  vandaag: toonVandaag,
  plan: toonPlan,
  training: toonTraining,
  beschikbaarheid: toonBeschikbaarheid,
  loopjes: toonLoopjes,
  loopje: toonLoopje,
  'loopje-nieuw': toonLoopjeNieuw,
  activiteit: toonActiviteit,
  'activiteit-nieuw': toonActiviteitNieuw,
  pauze: toonPauze,
  testloop: toonTestloopInplannen,
  records: toonRecords,
  voortgang: toonVoortgang,
  week: toonWeek,
  weekaanpassen: toonWeekAanpassen,
  instellingen: toonInstellingen,
  start: toonOnboarding,
  rekenhulpen: toonRekenhulpen,
};

// Bij welke tab een scherm hoort (voor de markering onderin)
const TAB_VAN = { instellingen: 'vandaag', rekenhulpen: 'vandaag', start: 'vandaag', beschikbaarheid: 'vandaag', training: 'plan', loopje: 'loopjes', 'loopje-nieuw': 'loopjes', activiteit: 'loopjes', 'activiteit-nieuw': 'loopjes', pauze: 'vandaag', testloop: 'vandaag', records: 'voortgang', week: 'vandaag', weekaanpassen: 'plan' };
const ZONDER_NAV = ['start'];

function toon() {
  const [gevraagd, ...extra] = location.hash.slice(1).split('/');
  const naam = SCHERMEN[gevraagd] ? gevraagd : 'vandaag';
  const tonen = SCHERMEN[naam];

  // Elk scherm krijgt een vers vlak, zodat koppelingen van het vorige scherm verdwijnen
  const oud = document.getElementById('scherm');
  const scherm = oud.cloneNode(false);
  oud.replaceWith(scherm);
  try {
    tonen(scherm, ...extra);
  } catch (fout) {
    // Nooit een leeg scherm: laat zien dat er iets misging, met de foutmelding voor de maker
    console.error(fout);
    scherm.innerHTML = `
      <div class="leeg-scherm">
        <h1>Oeps</h1>
        <p>Dit scherm kon niet worden getoond. Je gegevens zijn niet aangetast.</p>
        <p>Probeer een ander tabblad, of maak via Profiel een back-up en geef die door aan wie de app bouwt.</p>
        <a class="knop" href="#instellingen">Naar Profiel</a>
        <p class="toelichting" style="font-size:12px">Foutmelding: ${String(fout?.message ?? fout).replace(/</g, '&lt;')}</p>
      </div>`;
  }
  window.scrollTo(0, 0);

  document.body.classList.toggle('zonder-nav', ZONDER_NAV.includes(naam));
  const tab = TAB_VAN[naam] ?? naam;
  document.querySelectorAll('nav.tabs a').forEach((a) => {
    if (a.getAttribute('href') === `#${tab}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

try { werkOudPlanBij(); } catch (e) { console.error('Plan bijwerken mislukt', e); } // het oude plan blijft dan staan

window.addEventListener('hashchange', toon);
toon();

// Garmin: nieuwe loopjes ophalen bij het openen (en weer tevoorschijn halen) van de app.
// Alleen schermen zonder invoervelden worden daarna opnieuw getekend.
const OPNIEUW_TEKENEN = ['', 'vandaag', 'plan', 'loopjes', 'week', 'voortgang'];
async function garminOphalen() {
  if (!isGekoppeld()) return;
  controleerVerloop();
  try {
    const r = await haalOp();
    if (r && (r.loopjes || r.anders)) {
      meld(ophaalTekst(r));
      if (OPNIEUW_TEKENEN.includes(location.hash.slice(1).split('/')[0])) toon();
    }
  } catch (e) {
    console.warn('Garmin ophalen mislukt', e); // melding op Vandaag bij een verlopen sleutel (garmin.js)
  }
}
garminOphalen();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') garminOphalen(); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker niet geregistreerd', e));
}
