// Score 0–100 voor hoe goed een training is uitgevoerd (SPEC 5.5).
// Pure rekenfunctie, los te testen (zie tests.js).
//
// Regels (gekozen door de gebruiker, december 2026):
// - Per km: binnen het doelbereik = vol punt; daarbuiten lopen de punten af tot 0 bij 15 s ernaast.
// - Tempo-onderdelen (kern) tellen 3× zo zwaar als rustige onderdelen (in- en uitlopen).
// - Totaal: 75% tempo, 25% afstand gehaald (vanaf 95% van de geplande afstand = vol).
// - Intervallen en tempoblokken: het hele deel samen tegen het verwachte gemiddelde
//   (blokken op doeltempo, dribbelpauzes rustig), marge ±10 s.
// - Testloop: afgemaakt en gelijkmatig (verschil snelste/langzaamste km tot 10 s = vol, 0 bij 40 s).
// - Wedstrijd: tijd tegen de voorspelling (sneller of gelijk = vol).
// - Loopje zonder geplande training: geen score.
import { tempo, km } from './opmaak.js';
import { voorspellingVoor } from './vdot.js';

export const SCORE = {
  zachteMarge: 15,      // s/km buiten het bereik waarbij een km 0 punten krijgt
  doelMarge: 5,         // ± s/km rond een vast doeltempo (drempel, interval)
  blokMarge: 10,        // ± s/km voor het gemiddelde van blokken met pauzes
  kernGewicht: 3,
  aandeelTempo: 0.75,
  afstandVol: 0.95,
  gelijkmatigVol: 10,
  gelijkmatigNul: 40,
};

const rustigMidden = (tp) => (tp.rustig[0] + tp.rustig[1]) / 2;

// Doelbereik [snelste, langzaamste] in s/km voor een onderdeel, of null als er geen tempodoel is
function doelBereik(o, tp) {
  if (!tp) return null;
  const rond = (midden, marge) => [midden - marge, midden + marge];
  const zoneTempo = { drempel: tp.drempel, interval: tp.interval, marathon: tp.marathon, doel: tp.doel }[o.zone];
  if (o.zone === 'rustig') return [tp.rustig[1], tp.rustig[0]];
  if (zoneTempo == null) return null;
  const herstel = o.herstelKm ?? 0;
  if (herstel > 0) {
    const verwacht = ((o.km - herstel) * zoneTempo + herstel * rustigMidden(tp)) / o.km;
    return rond(verwacht, SCORE.blokMarge);
  }
  return rond(zoneTempo, SCORE.doelMarge);
}

export function punten(p, [snel, traag]) {
  if (p >= snel && p <= traag) return 1;
  const naast = p < snel ? snel - p : p - traag;
  return Math.max(0, 1 - naast / SCORE.zachteMarge);
}

function oordeel(p, [snel, traag]) {
  if (p < snel) return snel - p <= 8 ? 'iets te snel' : 'te snel';
  if (p > traag) return p - traag <= 8 ? 'iets te langzaam' : 'te langzaam';
  return 'netjes';
}

// Welke km-tijden horen bij welk onderdeel: op basis van het midden van elke km
export function verdeelSplits(onderdelen, splits) {
  const grenzen = [];
  let tot = 0;
  for (const o of onderdelen) { tot += o.km ?? 0; grenzen.push(tot); }
  return splits.map((_, k) => {
    const midden = k + 0.5;
    const i = grenzen.findIndex((g) => midden <= g);
    return i === -1 ? onderdelen.length - 1 : i;
  });
}

function naamVan(o, i, onderdelen) {
  const heeftKern = onderdelen.some((x) => !['rustig', 'herhaling'].includes(x.zone));
  if (o.zone === 'rustig') {
    if (!heeftKern) return 'rustig tempo';
    return i === 0 ? 'inlopen' : 'uitlopen';
  }
  if (o.zone === 'drempel') return o.herstelKm ? 'tempoblokken' : 'tempoblok';
  if (o.zone === 'interval') return 'intervallen';
  if (o.zone === 'doel') return o.herstelKm ? 'doeltempo-blokken' : 'doeltempo-stuk';
  return o.label;
}

const hoofdletter = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function scoreLabel(score) {
  if (score >= 85) return 'Goed uitgevoerd';
  if (score >= 70) return 'Netjes';
  if (score >= 50) return 'Wisselend';
  return 'Anders dan gepland';
}

// training: geplande training (of null), loopje: { afstandKm, duurSec, splits }
// niveau: { tempos, voorspellingSec } dat gold op de dag van het loopje (of null)
// Geeft { score, label, uitleg, kmZones } of null (geen geplande training)
export function berekenScore(training, loopje, niveau) {
  if (!training) return null;
  const tp = niveau?.tempos ?? null;
  const voorspeldSec = voorspellingVoor(training, niveau);
  const splits = loopje.splits ?? [];
  const delen = [];
  const opmerkingen = [];

  // Afstand of duur gehaald
  let afstandScore;
  let afstandTekst = '';
  if (training.type === 'loopwandel') {
    const gepland = training.onderdelen.reduce((s, o) => s + (o.min ?? 0), 0) * 60;
    afstandScore = Math.min(1, loopje.duurSec / (gepland * SCORE.afstandVol));
    if (afstandScore < 1) afstandTekst = `${Math.round(loopje.duurSec / 60)} van ${Math.round(gepland / 60)} minuten gedaan`;
  } else {
    afstandScore = training.afstandKm ? Math.min(1, loopje.afstandKm / (training.afstandKm * SCORE.afstandVol)) : 1;
    if (afstandScore < 1) afstandTekst = `${km(loopje.afstandKm)} van ${km(training.afstandKm)} km gelopen`;
  }

  // Tempo per onderdeel
  const onderdelen = training.onderdelen.filter((o) => o.km != null);
  const indeling = verdeelSplits(onderdelen, splits);
  const kmZones = indeling.map((i) => onderdelen[i]?.zone ?? 'rustig');
  const heeftKern = onderdelen.some((o) => !['rustig', 'herhaling'].includes(o.zone));

  if (training.type === 'loopwandel' || training.type === 'kracht') {
    // Geen tempodoel: alleen gedaan of niet
  } else if (!splits.length) {
    // Zonder tijden per km: gemiddeld tempo tegen het verwachte gemiddelde
    const gem = loopje.duurSec / loopje.afstandKm;
    if (training.type === 'wedstrijd' && voorspeldSec) {
      const verschil = (loopje.duurSec - voorspeldSec) / loopje.afstandKm;
      delen.push({ gewicht: 1, punten: verschil <= 0 ? 1 : Math.max(0, 1 - verschil / SCORE.zachteMarge) });
    } else if (tp && !['test', 'wedstrijd'].includes(training.type)) {
      const bereiken = onderdelen.map((o) => ({ o, b: doelBereik(o, tp) })).filter((x) => x.b);
      const totaal = bereiken.reduce((s, x) => s + x.o.km, 0);
      if (totaal) {
        const midden = bereiken.reduce((s, x) => s + x.o.km * (x.b[0] + x.b[1]) / 2, 0) / totaal;
        const marge = heeftKern ? SCORE.blokMarge : (tp.rustig[0] - tp.rustig[1]) / 2;
        const bereik = [midden - marge, midden + marge];
        delen.push({ gewicht: 1, punten: punten(gem, bereik) });
        const o = oordeel(gem, bereik);
        opmerkingen.push(`gemiddeld ${o === 'netjes' ? 'netjes op' : o} tempo (${tempo(gem)} /km)`);
      }
    }
    opmerkingen.push('zonder tijden per km is alleen het gemiddelde beoordeeld');
  } else {
    onderdelen.forEach((o, i) => {
      const eigen = splits.filter((_, k) => indeling[k] === i);
      if (!eigen.length || o.zone === 'herhaling') return;
      const gewicht = o.km * (heeftKern && o.zone !== 'rustig' ? SCORE.kernGewicht : 1);
      const gem = eigen.reduce((a, b) => a + b, 0) / eigen.length;
      const naam = naamVan(o, i, onderdelen);

      if (o.zone === 'test') {
        const spreiding = Math.max(...eigen) - Math.min(...eigen);
        const p = spreiding <= SCORE.gelijkmatigVol ? 1
          : Math.max(0, 1 - (spreiding - SCORE.gelijkmatigVol) / (SCORE.gelijkmatigNul - SCORE.gelijkmatigVol));
        delen.push({ gewicht, punten: p, kern: true });
        opmerkingen.unshift(`testloop in ${tempo(gem)} /km${p === 1 ? ', gelijkmatig gelopen' : `, ${spreiding} s verschil tussen je snelste en langzaamste km`}`);
        return;
      }
      if (o.zone === 'wedstrijd') {
        const tijdSec = loopje.duurSec;
        const p = !voorspeldSec ? 1
          : tijdSec <= voorspeldSec ? 1
          : Math.max(0, 1 - ((tijdSec - voorspeldSec) / loopje.afstandKm) / SCORE.zachteMarge);
        delen.push({ gewicht, punten: p, kern: true });
        opmerkingen.unshift(voorspeldSec
          ? `${tijdSec <= voorspeldSec ? 'sneller dan' : 'langzamer dan'} de voorspelde tijd`
          : 'wedstrijd uitgelopen');
        return;
      }

      const bereik = doelBereik(o, tp);
      if (!bereik) return;
      // Blokken met pauzes: het gemiddelde van het hele deel telt; anders elke km apart
      const p = o.herstelKm
        ? punten(gem, bereik)
        : eigen.reduce((s, x) => s + punten(x, bereik), 0) / eigen.length;
      delen.push({ gewicht, punten: p, kern: o.zone !== 'rustig' });
      const o2 = oordeel(gem, bereik);
      if (o.zone !== 'rustig' || !heeftKern) {
        const metPauzes = o.herstelKm ? ' incl. pauzes' : '';
        opmerkingen.unshift(o2 === 'netjes'
          ? (metPauzes ? `${naam} netjes (gemiddeld ${tempo(gem)}${metPauzes})` : `${naam} netjes rond ${tempo(gem)}`)
          : `${naam} ${o2} (${tempo(gem)}${metPauzes}, doel ${tempo(bereik[0])}–${tempo(bereik[1])})`);
      } else if (o2 !== 'netjes') {
        opmerkingen.push(`${naam} ${o2}`);
      }
    });
  }

  const totaalGewicht = delen.reduce((s, d) => s + d.gewicht, 0);
  const tempoScore = totaalGewicht ? delen.reduce((s, d) => s + d.gewicht * d.punten, 0) / totaalGewicht : 1;
  const score = Math.round(100 * (SCORE.aandeelTempo * tempoScore + (1 - SCORE.aandeelTempo) * afstandScore));

  if (afstandTekst) opmerkingen.push(afstandTekst);
  if (!opmerkingen.length) opmerkingen.push(training.type === 'loopwandel' ? 'training afgemaakt' : 'netjes uitgevoerd');
  const uitleg = `${hoofdletter(opmerkingen.join(', '))}.`;

  return { score, label: scoreLabel(score), uitleg, kmZones };
}
