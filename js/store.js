// Opslagmodule: de enige plek in de app die localStorage aanraakt.
// Alles staat onder één sleutel, met een versienummer voor latere formaatwijzigingen.

const SLEUTEL = 'hardloopapp';
export const FORMAAT_VERSIE = 2;

function leeg() {
  return {
    versie: FORMAAT_VERSIE,
    voorbeeld: false,      // true als de voorbeeldgegevens geladen zijn
    profiel: null,         // ervaring, doel, wedstrijddatum, niveau (tempo's)
    beschikbaarheid: null, // per weekdag: kan lopen + minuten
    plan: null,            // weken met trainingen
    loopjes: [],           // via loopjes.js lezen en schrijven
    activiteiten: [],      // andere trainingen, zoals een dansles (via activiteiten.js)
    feedback: [],          // zwaarte en gevoel per training
    testen: [],            // testlopen en uitslagen die als test tellen
    records: [],
    pauzes: [],            // ziek of blessure: { soort, van, tot }
    aanpassingen: [],      // bijsturingen die ook na herberekenen gelden (zie bijsturen.js)
    meldingen: [],         // korte berichten op Vandaag: { id, datum, tekst }
    bijsturen: {},         // wat al is afgehandeld, bijv. { zwaarAfgehandeldTot: datum }
    garmin: null,          // koppeling: { sinds, laatsteOphaal, opgehaald: [garminId] } (sleutel staat apart, zie hieronder)
    weekAfwijkingen: {},   // zelf aangepaste weken: { 'JJJJ-MM-DD' (maandag): { beschikbaarheid, extra } }
  };
}

let cache = null;

function lees() {
  if (cache) return cache;
  try {
    const ruw = localStorage.getItem(SLEUTEL);
    cache = ruw ? migreer(JSON.parse(ruw)) : leeg();
  } catch (e) {
    console.error('Opslag kon niet gelezen worden', e);
    cache = leeg();
  }
  return cache;
}

function schrijf() {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(cache));
  } catch (e) {
    console.error('Opslag kon niet geschreven worden', e);
    throw e;
  }
}

// Ophalen van latere formaten gebeurt hier, stap voor stap per versie.
function migreer(data) {
  const basis = leeg();
  const uit = { ...basis, ...data };
  // Versie 1 → 2: trainingen bewaren het soort tempo (zone) in plaats van seconden.
  // Het oude plan vervalt; Vandaag biedt aan een nieuw plan te maken.
  if ((uit.versie ?? 1) < 2) uit.plan = null;

  // Profiel uit de eerste voorbeeldgegevens (stap 1): het doel was tekst ('halve') in plaats van
  // { type, afstandKm }. Gecontroleerd op vorm, niet op versie, zodat ook een al opgeslagen
  // kapotte combinatie wordt hersteld. Oude voorbeeldgegevens: alles leeg (opnieuw te laden);
  // een eigen profiel: doel omzetten en het plan opnieuw laten maken.
  if (uit.profiel && typeof uit.profiel.doel !== 'object') {
    if (uit.voorbeeld) return { ...leeg() };
    const AFSTAND = { '5k': 5, '10k': 10, halve: 21.0975, marathon: 42.195 };
    const type = AFSTAND[uit.profiel.doel] ? uit.profiel.doel : 'halve';
    uit.profiel = { ...uit.profiel, doel: { type, afstandKm: AFSTAND[type] } };
    uit.plan = null;
  }
  uit.versie = FORMAAT_VERSIE;
  return uit;
}

export function haal(onderdeel) {
  return lees()[onderdeel];
}

export function zet(onderdeel, waarde) {
  lees()[onderdeel] = waarde;
  schrijf();
}

export function isLeeg() {
  const d = lees();
  return !d.profiel && !d.plan && d.loopjes.length === 0;
}

export function vervangAlles(data) {
  cache = migreer(data);
  schrijf();
}

export function exporteer() {
  return JSON.parse(JSON.stringify(lees()));
}

export function wisAlles() {
  cache = leeg();
  schrijf();
}

// Geheimen (zoals de Garmin-sleutel) staan onder een eigen sleutel, zodat ze nooit in een
// back-up of export terechtkomen. Alleen voor deze telefoon.
const GEHEIM = 'hardloopapp-geheim';

function leesGeheim() {
  try { return JSON.parse(localStorage.getItem(GEHEIM) ?? '{}'); } catch { return {}; }
}

export function haalGeheim(naam) {
  return leesGeheim()[naam] ?? null;
}

export function zetGeheim(naam, waarde) {
  const g = leesGeheim();
  if (waarde == null) delete g[naam]; else g[naam] = waarde;
  localStorage.setItem(GEHEIM, JSON.stringify(g));
}
