// Loopjes: alle loopjes op een rij, nieuwste boven, met score.
import { alleLoopjes } from '../loopjes.js';
import { zoekTraining } from '../planbeheer.js';
import { berekenScore } from '../score.js';
import { niveauOp } from '../niveau.js';
import { feedbackVan } from '../feedback.js';
import { naamVanLoopje } from './loopje.js';
import { tempo, tijd, km } from '../opmaak.js';
import * as datum from '../datum.js';

export function toonLoopjes(el) {
  const lijst = alleLoopjes();
  const rijen = lijst.map((l) => {
    const training = l.trainingId ? zoekTraining(l.trainingId)?.training ?? null : null;
    const uitslag = berekenScore(training, l, niveauOp(l.datum));
    const zonderFeedback = !feedbackVan(l.id);
    return `
      <a class="plan-rij loopje-rij" href="#loopje/${l.id}">
        <span class="plan-dag">${datum.dagKort(l.datum)}</span>
        <span class="plan-wat">
          <span class="plan-titel">${naamVanLoopje(l, training)}</span>
          <span class="plan-sub">${km(l.afstandKm, 1)} km · ${tijd(l.duurSec)} · ${tempo(l.duurSec / l.afstandKm)} /km${zonderFeedback ? ' · <span class="roze">hoe ging het?</span>' : ''}</span>
        </span>
        <span class="loopje-score">${uitslag ? uitslag.score : '–'}</span>
      </a>`;
  }).join('');

  el.innerHTML = `
    <h1 class="scherm-titel">Loopjes</h1>
    <a class="knop-hoofd" href="#loopje-nieuw">Loopje toevoegen</a>
    ${lijst.length
      ? `<div class="plan-week"><div class="plan-rijen" style="border-top:0">${rijen}</div></div>`
      : '<p class="toelichting">Nog geen loopjes. Voeg je eerste loopje toe na je training.</p>'}
    <p class="toelichting" style="font-size:13px">De kaart met je route volgt met de Garmin-koppeling.</p>`;
}
