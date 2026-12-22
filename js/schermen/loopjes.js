// Loopjes: alle loopjes en andere trainingen (zoals een dansles) op een rij, nieuwste boven, met score.
import { alleLoopjes } from '../loopjes.js';
import { alleActiviteiten, naamVanActiviteit } from '../activiteiten.js';
import { isGekoppeld, haalOp, ophaalTekst } from '../garmin.js';
import { meld } from '../melding.js';
import { zoekTraining } from '../planbeheer.js';
import { berekenScore } from '../score.js';
import { niveauOp } from '../niveau.js';
import { feedbackVan } from '../feedback.js';
import { naamVanLoopje } from './loopje.js';
import { tempo, tijd, km } from '../opmaak.js';
import * as datum from '../datum.js';

export function toonLoopjes(el) {
  const loopjes = alleLoopjes();
  const activiteiten = alleActiviteiten();
  const lijst = [...loopjes.map((l) => ({ datum: l.datum, l })), ...activiteiten.map((a) => ({ datum: a.datum, a }))]
    .sort((x, y) => y.datum.localeCompare(x.datum));
  const activiteitRij = (a) => {
    const training = a.trainingId ? zoekTraining(a.trainingId)?.training ?? null : null;
    return `
      <a class="plan-rij loopje-rij" href="#activiteit/${a.id}">
        <span class="plan-dag">${datum.dagKort(a.datum)}</span>
        <span class="plan-wat">
          <span class="plan-titel">${naamVanActiviteit(a)}</span>
          <span class="plan-sub">${a.duurMin} min · ${a.zwaarte ? `zwaarte ${a.zwaarte}/10` : '<span class="roze">hoe zwaar?</span>'}${training ? ` · in plaats van ${training.titel.toLowerCase()}` : ''}</span>
        </span>
        <span class="loopje-score">–</span>
      </a>`;
  };
  const rijen = lijst.map(({ l, a }) => {
    if (a) return activiteitRij(a);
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
    <a class="ook-vandaag" href="#activiteit-nieuw">Iets anders gedaan? <span class="roze">Bijv. een dansles</span></a>
    ${isGekoppeld() ? '<button class="knop" type="button" data-actie="garmin-ophalen" style="flex:none">Nu ophalen uit Garmin</button>' : ''}
    ${lijst.length
      ? `<div class="plan-week"><div class="plan-rijen" style="border-top:0">${rijen}</div></div>`
      : '<p class="toelichting">Nog geen loopjes. Voeg je eerste loopje toe na je training.</p>'}
    <p class="toelichting" style="font-size:13px">De kaart met je route volgt later.</p>`;

  el.querySelector('[data-actie="garmin-ophalen"]')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    e.target.textContent = 'Bezig…';
    try { meld(ophaalTekst(await haalOp({ geforceerd: true }))); } catch (err) { meld(err.message); }
    toonLoopjes(leegVlak(el));
  });
}

function leegVlak(el) {
  const nieuw = el.cloneNode(false);
  el.replaceWith(nieuw);
  return nieuw;
}
