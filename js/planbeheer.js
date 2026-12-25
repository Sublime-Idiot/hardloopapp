// Plan maken, bijwerken en trainingen aanpassen, met opslag via store.js.
import { haal, zet } from './store.js';
import { herbereken, bouwTraining, isHard, duurMin, VARIANTEN, AANPASBAAR, REGELS, PLAN_REGELS } from './plan.js';
import { huidigNiveau } from './niveau.js';
import { VERVANGBAAR } from './activiteiten.js';
import * as datum from './datum.js';
import {
  BIJSTUREN, gemisteSleuteltrainingen, vindInhaaldag, teZwaarVoorstel, opbouwNaPauze, pasAanpassingenToe,
} from './bijsturen.js';

const DAGNAMEN = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

// Langste loop van de afgelopen 30 dagen: uit haar loopjes, of wat ze zelf opgaf (telt even lang mee)
function langsteLoop() {
  const vanaf = datum.plusDagen(datum.vandaag(), -30);
  const p = haal('profiel');
  const kms = (haal('loopjes') ?? []).filter((l) => l.datum >= vanaf).map((l) => l.afstandKm);
  if (p?.langsteLoopKm && p.langsteLoopOp >= vanaf) kms.push(p.langsteLoopKm);
  return kms.length ? Math.max(...kms) : null;
}

function context() {
  const testen = (haal('testen') ?? []).map((t) => t.datum).sort();
  return {
    profiel: haal('profiel'),
    beschikbaarheid: haal('beschikbaarheid'),
    tempos: huidigNiveau()?.tempos ?? null,
    vandaag: datum.vandaag(),
    laatsteTestDatum: testen.at(-1) ?? null,
    weekAfwijkingen: haal('weekAfwijkingen') ?? {},
    langsteLoopKm: langsteLoop(),
  };
}

// ---------- Week aanpassen ----------
// Per week (maandag als sleutel): eigen dagen/minuten en/of een loop erbij (+1) of eraf (-1)
export function weekAfwijkingVan(weekStart) {
  return (haal('weekAfwijkingen') ?? {})[weekStart] ?? null;
}

export function zetWeekAfwijking(weekStart, afwijking) {
  const alle = { ...(haal('weekAfwijkingen') ?? {}) };
  if (afwijking) alle[weekStart] = afwijking;
  else delete alle[weekStart];
  zet('weekAfwijkingen', alle);
  const plan = werkPlanBij();
  return plan?.weken.find((w) => w.start === weekStart) ?? null;
}

// Nieuw plan, of het bestaande bijwerken vanaf vandaag (zie herbereken in plan.js).
// Bijsturingen (lichter, opbouw na pauze, zelf ingeplande testloop) blijven gelden.
export function werkPlanBij() {
  const c = context();
  if (!c.profiel || !c.beschikbaarheid) return null;
  const plan = pasAanpassingenToe(herbereken(haal('plan'), c), haal('aanpassingen'), c.vandaag);
  zet('plan', plan);
  return plan;
}

// Na een app-update met nieuwe planregels: het bestaande plan één keer bijwerken (aangeroepen in app.js)
export function werkOudPlanBij() {
  const plan = haal('plan');
  if (!plan || !haal('profiel') || plan.doel?.type === 'str' || haal('voorbeeld')) return;
  if ((plan.regels ?? 1) >= PLAN_REGELS || !plan.weken.some((w) => datum.plusDagen(w.start, 6) >= datum.vandaag())) return;
  const nieuw = werkPlanBij();
  if (nieuw?.lang) {
    voegMeldingToe(`Je plan is vernieuwd: je lange duurlopen groeien nu tot ${String(nieuw.lang.langsteKm).replace('.', ',')} km. Loop je eerst nog een andere afstand, of klopt je langste loop niet? Vul dat in via Profiel aanpassen.`);
  }
}

// ---------- Meldingen op Vandaag ----------
export function meldingen() {
  return haal('meldingen') ?? [];
}

export function voegMeldingToe(tekst) {
  zet('meldingen', [...meldingen(), { id: `m${Date.now()}`, datum: datum.vandaag(), tekst }]);
}

export function verbergMelding(id) {
  zet('meldingen', meldingen().filter((m) => m.id !== id));
}

function voegAanpassingToe(a) {
  zet('aanpassingen', [...(haal('aanpassingen') ?? []), a]);
}

// ---------- Gemiste sleuteltrainingen ----------
// Voorstellen: [{ training, naar }] (naar = null: vervalt)
export function gemistVoorstellen() {
  const plan = haal('plan');
  if (!plan || actievePauze()) return [];
  const c = context();
  return gemisteSleuteltrainingen(plan, c.vandaag, haal('pauzes') ?? [])
    .map((t) => ({ training: t, naar: vindInhaaldag(plan, t, c.beschikbaarheid, c.vandaag, c.tempos) }));
}

// Verplaatst een training naar een andere datum (ook naar een andere week).
// Een rustige loop die op die dag stond, vervalt.
export function verplaatsGemist(id, naar) {
  const { plan, week, training } = zoekTraining(id);
  const doel = plan.weken.find((w) => naar >= w.start && naar <= datum.plusDagen(w.start, 6));
  for (const t of doel.trainingen) {
    if (t.datum === naar && t.type !== 'kracht' && t.status === 'gepland') {
      t.status = 'vervallen';
      t.reden = `Plaats gemaakt voor je ${training.titel.toLowerCase()}`;
    }
  }
  const van = training.datum;
  week.trainingen = week.trainingen.filter((t) => t !== training);
  training.datum = naar;
  training.vast = true; // blijft staan als het plan later opnieuw wordt ingedeeld
  training.reden = `Verplaatst van ${datum.dagKort(van)}: toen niet gelopen`;
  doel.trainingen.push(training);
  bewaar(plan);
}

export function laatVervallen(id, reden = 'Niet gelopen') {
  const { plan, training } = zoekTraining(id);
  training.status = 'vervallen';
  training.reden = reden;
  bewaar(plan);
}

// ---------- Te zwaar ----------
export function teZwaar() {
  if (actievePauze()) return null;
  return teZwaarVoorstel(haal('loopjes') ?? [], haal('feedback') ?? [], haal('bijsturen')?.zwaarAfgehandeldTot ?? null);
}

export function handelTeZwaarAf(voorstel, akkoord) {
  zet('bijsturen', { ...(haal('bijsturen') ?? {}), zwaarAfgehandeldTot: voorstel.totDatum });
  if (!akkoord) return;
  const van = datum.vandaag();
  voegAanpassingToe({
    soort: 'lichter', van, tot: datum.plusDagen(van, BIJSTUREN.lichterDagen - 1), stappen: BIJSTUREN.lichterStappen,
    reden: 'Lichter gemaakt na twee zware trainingen',
  });
  werkPlanBij();
}

// ---------- Ziek of blessure ----------
export function actievePauze() {
  return (haal('pauzes') ?? []).find((p) => !p.tot) ?? null;
}

export function meldPauze(soort, van) {
  zet('pauzes', [...(haal('pauzes') ?? []), { soort, van, tot: null }]);
}

// Weer fit: trainingen tijdens de pauze vervallen, daarna rustig opbouwen
export function weerFit() {
  const pauze = actievePauze();
  if (!pauze) return null;
  const vandaag = datum.vandaag();
  const gisteren = datum.plusDagen(vandaag, -1);
  const dagen = Math.max(0, datum.dagenTussen(pauze.van, vandaag));
  // Pauze afsluiten: liep tot en met gisteren (of alleen de meldingsdag)
  zet('pauzes', (haal('pauzes') ?? []).map((p) => (p.tot ? p : { ...p, tot: gisteren < p.van ? p.van : gisteren })));

  const plan = haal('plan');
  const woord = pauze.soort === 'blessure' ? 'blessure' : 'ziekte';
  for (const t of (plan?.weken ?? []).flatMap((w) => w.trainingen)) {
    if (t.status === 'gepland' && t.datum >= pauze.van && t.datum < vandaag) {
      t.status = 'vervallen';
      t.reden = pauze.soort === 'blessure' ? 'Geblesseerd' : 'Ziek';
    }
  }
  if (plan) zet('plan', plan);

  const { factoren, test } = opbouwNaPauze(dagen);
  factoren.forEach((schaal, k) => {
    if (schaal >= 1) return;
    voegAanpassingToe({
      soort: 'opbouw', van: datum.plusDagen(vandaag, k * 7), tot: datum.plusDagen(vandaag, k * 7 + 6), schaal,
      reden: `Rustig opbouwen na ${woord} (${Math.round(schaal * 100)}%)`,
    });
  });
  werkPlanBij();
  let testDatum = null;
  if (test) testDatum = planTestloopVanaf(datum.plusDagen(vandaag, factoren.length * 7), `Testloop na ${dagen} dagen ${woord}: je tempo's zijn waarschijnlijk veranderd`);

  const WEEKNAMEN = ['deze week', 'volgende week', 'de week daarna'];
  const stappen = factoren.filter((f) => f < 1).map((f, k) => `${WEEKNAMEN[k]} ${Math.round(f * 100)}%`).join(', ');
  voegMeldingToe([
    'Welkom terug.',
    stappen ? `Je bouwt rustig op: ${stappen}.` : 'Je pakt het plan weer gewoon op.',
    testDatum ? `Op ${datum.dagKort(testDatum)} staat een testloop, zodat je tempo's weer kloppen.` : '',
    pauze.soort === 'blessure' ? 'Heb je nog klachten? Laat je dan eerst adviseren door een arts of fysiotherapeut.' : '',
  ].filter(Boolean).join(' '));
  return { dagen, factoren, testDatum, soort: pauze.soort };
}

// ---------- Testloop zelf inplannen ----------
// Eerste geschikte trainingsdag vanaf een datum (liefst een kwaliteitsdag)
function planTestloopVanaf(vanaf, reden) {
  const plan = haal('plan');
  const kandidaten = (plan?.weken ?? []).flatMap((w) => w.trainingen)
    .filter((t) => t.datum >= vanaf && t.status === 'gepland' && ['drempel', 'interval', 'versnellingen', 'rustig'].includes(t.type))
    .sort((a, b) => (a.datum.localeCompare(b.datum)));
  const voorkeur = kandidaten.find((t) => ['drempel', 'interval', 'versnellingen'].includes(t.type)) ?? kandidaten[0];
  if (!voorkeur) return null;
  planTestloop(voorkeur.datum, reden);
  return voorkeur.datum;
}

export function testloopWaarschuwingen(dag) {
  const plan = haal('plan');
  const meldingenLijst = [];
  const b = (haal('beschikbaarheid') ?? [])[datum.weekdagIndex(dag)];
  if (!b?.kan) meldingenLijst.push(`Op ${DAGNAMEN[datum.weekdagIndex(dag)]} heb je aangegeven dat je niet kunt.`);
  const alleT = (plan?.weken ?? []).flatMap((w) => w.trainingen).filter((t) => t.status !== 'vervallen');
  const opDag = alleT.find((t) => t.datum === dag && t.type !== 'kracht');
  if (opDag && opDag.type !== 'rustig' && opDag.type !== 'versnellingen') meldingenLijst.push(`De ${opDag.titel.toLowerCase()} van die dag vervalt.`);
  for (const t of alleT) {
    if (t !== opDag && isHard(t) && Math.abs(datum.dagenTussen(t.datum, dag)) === 1) {
      meldingenLijst.push(`Dan heb je twee zware trainingen achter elkaar (ook ${t.titel.toLowerCase()} op ${datum.dagKort(t.datum)}).`);
    }
  }
  if (!(plan?.weken ?? []).some((w) => dag >= w.start && dag <= datum.plusDagen(w.start, 6))) meldingenLijst.push('Deze datum valt buiten je plan.');
  return meldingenLijst;
}

export function planTestloop(dag, reden = 'Zelf ingepland') {
  voegAanpassingToe({ soort: 'test', datum: dag, reden });
  const plan = pasAanpassingenToe(haal('plan'), [{ soort: 'test', datum: dag, reden }], datum.vandaag());
  zet('plan', plan);
}

// Trainingen op een datum waar nog een loopje bij kan (geen kracht, nog niet voltooid)
export function openTrainingenOp(dag) {
  const plan = haal('plan');
  return (plan?.weken ?? []).flatMap((w) => w.trainingen)
    .filter((t) => t.datum === dag && t.type !== 'kracht' && t.status === 'gepland');
}

export function koppelLoopje(trainingId, loopjeId) {
  const gevonden = zoekTraining(trainingId);
  if (!gevonden) return;
  gevonden.training.status = 'gedaan';
  gevonden.training.loopjeId = loopjeId;
  bewaar(gevonden.plan);
}

// Andere training (zoals een dansles) die een rustige loop vervangt: telt als gedaan
export function rustigeLopenOp(dag) {
  return openTrainingenOp(dag).filter((t) => VERVANGBAAR.has(t.type));
}

export function koppelActiviteit(trainingId, activiteitId) {
  const gevonden = zoekTraining(trainingId);
  if (!gevonden || !VERVANGBAAR.has(gevonden.training.type) || gevonden.training.status !== 'gepland') return false;
  gevonden.training.status = 'gedaan';
  gevonden.training.activiteitId = activiteitId;
  bewaar(gevonden.plan);
  return true;
}

export function ontkoppelActiviteit(activiteitId) {
  const plan = haal('plan');
  const t = (plan?.weken ?? []).flatMap((w) => w.trainingen).find((x) => x.activiteitId === activiteitId);
  if (!t) return;
  t.status = 'gepland';
  t.activiteitId = null;
  bewaar(plan);
}

// Na verwijderen van een loopje: de training is weer gepland
export function ontkoppelLoopje(loopjeId) {
  const plan = haal('plan');
  const t = (plan?.weken ?? []).flatMap((w) => w.trainingen).find((x) => x.loopjeId === loopjeId);
  if (!t) return;
  t.status = 'gepland';
  t.loopjeId = null;
  bewaar(plan);
}

export function zoekTraining(id) {
  const plan = haal('plan');
  for (const week of plan?.weken ?? []) {
    const training = week.trainingen.find((t) => t.id === id);
    if (training) return { plan, week, training };
  }
  return null;
}

function bewaar(plan) {
  for (const w of plan.weken) w.trainingen.sort((a, b) => a.datum.localeCompare(b.datum));
  zet('plan', plan);
}

// Naar welke dagen kan deze training? Andere dagen in dezelfde week, vanaf vandaag.
export function verschuifOpties(id) {
  const gevonden = zoekTraining(id);
  if (!gevonden) return [];
  const { week, training } = gevonden;
  const beschikbaarheid = haal('beschikbaarheid') ?? [];
  const opties = [];
  for (let i = 0; i < 7; i++) {
    const d = datum.plusDagen(week.start, i);
    if (d === training.datum || d < datum.vandaag()) continue;
    const bezet = week.trainingen.filter((t) => t.datum === d && t.id !== id);
    const kan = !bezet.some((t) => t.status === 'gedaan');
    opties.push({ datum: d, kan, beschikbaar: !!beschikbaarheid[i]?.kan, bezet });
  }
  return opties;
}

// Waarschuwingen voordat ze verschuift (zij beslist)
export function verschuifWaarschuwingen(id, naar) {
  const { plan, week, training } = zoekTraining(id);
  const beschikbaarheid = haal('beschikbaarheid') ?? [];
  const dag = beschikbaarheid[datum.weekdagIndex(naar)];
  const dagnaam = DAGNAMEN[datum.weekdagIndex(naar)];
  const meldingen = [];
  if (!dag?.kan) meldingen.push(`Op ${dagnaam} heb je aangegeven dat je niet kunt.`);
  else {
    const tempos = huidigNiveau()?.tempos ?? null;
    const opDag = week.trainingen.filter((t) => t.datum === naar && t.id !== id && t.type === 'kracht');
    const minuten = duurMin(training, tempos) + opDag.length * REGELS.krachtMin;
    if (minuten > dag.minuten) meldingen.push(`Deze training duurt ±${minuten} min, op ${dagnaam} heb je ${dag.minuten} min.`);
  }
  if (isHard(training)) {
    const alle = plan.weken.flatMap((w) => w.trainingen).filter((t) => t.id !== id);
    const wissel = week.trainingen.find((t) => t.datum === naar && t.id !== id && t.type !== 'kracht');
    const buren = alle.filter((t) => t !== wissel && isHard(t) && Math.abs(datum.dagenTussen(t.datum, naar)) === 1);
    for (const b of buren) meldingen.push(`Dan heb je twee zware trainingen achter elkaar (ook ${b.titel.toLowerCase()} op ${datum.dagKort(b.datum)}).`);
  }
  return meldingen;
}

// Verschuift; staat er op die dag al een (niet voltooide) loop, dan wisselen ze van dag
export function verschuif(id, naar) {
  const { plan, week, training } = zoekTraining(id);
  const van = training.datum;
  const isLoop = (t) => t.type !== 'kracht';
  if (isLoop(training)) {
    for (const t of week.trainingen) if (t.datum === naar && t.id !== id && isLoop(t) && t.status === 'gepland') t.datum = van;
  }
  training.datum = naar;
  bewaar(plan);
}

// Krachttraining afvinken (daar hoort geen loopje bij)
export function zetKrachtGedaan(id, gedaan) {
  const { plan, training } = zoekTraining(id);
  if (training.type !== 'kracht') return;
  training.status = gedaan ? 'gedaan' : 'gepland';
  bewaar(plan);
}

export function wisselVast(id) {
  const { plan, training } = zoekTraining(id);
  training.vast = !training.vast;
  bewaar(plan);
  return training.vast;
}

export function kanVervangen(t) {
  return (VARIANTEN[t.type] ?? 1) > 1 && t.status === 'gepland';
}

export function vervang(id) {
  const { plan, week, training } = zoekTraining(id);
  const nieuw = bouwTraining({ ...training, variant: ((training.variant ?? 0) + 1) % VARIANTEN[training.type] });
  week.trainingen[week.trainingen.indexOf(training)] = nieuw;
  bewaar(plan);
  return nieuw;
}

export function kanAanpassen(t, richting) {
  if (!AANPASBAAR.has(t.type) || t.tussendoel || t.status !== 'gepland') return false;
  const stap = (t.aanpassing ?? 0) + richting;
  return Math.abs(stap) <= REGELS.maxAanpassing;
}

// richting -1 = lichter, +1 = zwaarder (10% per stap)
export function pasAan(id, richting) {
  const { plan, week, training } = zoekTraining(id);
  if (!kanAanpassen(training, richting)) return null;
  const nieuw = bouwTraining({ ...training, aanpassing: (training.aanpassing ?? 0) + richting });
  week.trainingen[week.trainingen.indexOf(training)] = nieuw;
  bewaar(plan);
  return nieuw;
}
