// VDOT-berekening volgens Jack Daniels en Jimmy Gilbert (Oxygen Power, 1979).
// Pure rekenfuncties zonder opslag of scherm, zodat ze los te testen zijn (zie tests.html).

// Zuurstofverbruik (ml/kg/min) bij snelheid v in meter per minuut
function zuurstof(v) {
  return -4.60 + 0.182258 * v + 0.000104 * v * v;
}

// Fractie van de VO2max die je kunt volhouden gedurende t minuten
function fractie(t) {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
}

// VDOT uit een prestatie: afstand in meters, tijd in seconden
export function vdotUit(meters, sec) {
  const t = sec / 60;
  return zuurstof(meters / t) / fractie(t);
}

// Voorspelde tijd (sec) over een afstand bij een VDOT: zoek de tijd waarbij vdotUit gelijk is
export function voorspel(vdot, meters) {
  let snel = 60;
  let traag = 24 * 3600;
  for (let i = 0; i < 60; i++) {
    const midden = (snel + traag) / 2;
    if (vdotUit(meters, midden) > vdot) snel = midden;
    else traag = midden;
  }
  return (snel + traag) / 2;
}

// Tempo (sec per km) bij een fractie van de VDOT
function tempoBij(vdot, f) {
  const doel = f * vdot;
  const a = 0.000104, b = 0.182258, c = -4.60 - doel;
  const v = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); // meter per minuut
  return (1000 / v) * 60;
}

// Intensiteiten als fractie van de VDOT, afgestemd op de Daniels-tabel
// (gecontroleerd voor VDOT 30–60, zie tests.js):
// - rustig: de tabel geeft één waarde, die steeds op 70% ligt. Gekozen bereik:
//   tabelwaarde ±15 s per km (keuze van de gebruiker, december 2026).
// - drempel 88%, interval 97,5%.
// - marathontempo volgt uit de voorspelde marathontijd.
// - herhalingstempo is interval min 6 s per 400 m.
// Voorspelde tijd voor een wedstrijd uit het plan: het tussendoel heeft een eigen afstand
export function voorspellingVoor(training, niveau) {
  if (training?.tussendoel) return niveau?.vdot ? voorspel(niveau.vdot, training.basisKm * 1000) : null;
  return niveau?.voorspellingSec ?? null;
}

export const INTENSITEIT = {
  rustig: 0.70,
  rustigMarge: 15, // sec per km aan beide kanten
  drempel: 0.88,
  interval: 0.975,
  herhalingSneller: 15, // sec per km (= 6 s per 400 m)
};

// Alle trainingstempo's in sec per km. rustig is een bereik [langzaamste, snelste].
export function tempos(vdot) {
  const interval = tempoBij(vdot, INTENSITEIT.interval);
  const rustig = tempoBij(vdot, INTENSITEIT.rustig);
  return {
    rustig: [rustig + INTENSITEIT.rustigMarge, rustig - INTENSITEIT.rustigMarge],
    marathon: voorspel(vdot, 42195) / 42.195,
    drempel: tempoBij(vdot, INTENSITEIT.drempel),
    interval,
    herhaling: interval - INTENSITEIT.herhalingSneller,
  };
}
