// Voorbeeldgegevens: een halve-marathonplan van 14 weken, gemaakt door de echte
// plangenerator, waarin vandaag in week 6 valt. Plus loopjes voor de trainingen die
// al voorbij zijn. Alleen om de schermen te kunnen testen.
import { vervangAlles, zet } from './store.js';
import { voegToe } from './loopjes.js';
import { vdotUit, tempos } from './vdot.js';
import { maakPlan, zoneTempo } from './plan.js';
import { vandaag, maandagVan, plusDagen } from './datum.js';

const VOORBEELD_TEST_SEC = 26 * 60 + 30; // 5 km in 26:30 → drempeltempo ±5:34

// Voorspelbare 'willekeur', zodat de voorbeelddata elke keer hetzelfde oogt
function willekeur(zaad) {
  let s = zaad;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// Een loopje bij een geplande training: tijden per km rond het doeltempo van elk onderdeel
function maakLoopje(t, tp, rnd) {
  const halveKms = t.onderdelen.flatMap((o) => Array(Math.round((o.km ?? 0) * 2)).fill(o.zone));
  const splits = [];
  for (let i = 0; i + 1 < halveKms.length; i += 2) {
    const doel = (zoneTempo(halveKms[i], tp) + zoneTempo(halveKms[i + 1], tp)) / 2;
    const spreiding = halveKms[i] === 'rustig' ? 18 : 6;
    splits.push(Math.round(doel - spreiding / 2 + rnd() * spreiding));
  }
  // Een losse halve km aan het eind telt mee in afstand en tijd, niet als split
  const laatsteHalf = halveKms.length % 2 ? zoneTempo(halveKms.at(-1), tp) / 2 : 0;
  return {
    id: `l-${t.id}`, datum: t.datum, type: t.type, afstandKm: halveKms.length / 2,
    duurSec: Math.round(splits.reduce((a, b) => a + b, 0) + laatsteHalf), splits, bron: 'voorbeeld', trainingId: t.id,
  };
}

export function laadVoorbeeld() {
  const nu = vandaag();
  const start = plusDagen(maandagVan(nu), -5 * 7); // vandaag valt in week 6
  const tp = tempos(vdotUit(5000, VOORBEELD_TEST_SEC));
  const profiel = {
    ervaring: 'regelmatig',
    kmPerWeek: 20,
    doel: { type: 'halve', afstandKm: 21.0975 },
    wedstrijdDatum: plusDagen(start, 13 * 7 + 6),
    startMetTestloop: false,
  };
  const beschikbaarheid = [
    { dag: 'ma', kan: false, minuten: 45 }, { dag: 'di', kan: true, minuten: 75 },
    { dag: 'wo', kan: true, minuten: 45 }, { dag: 'do', kan: true, minuten: 60 },
    { dag: 'vr', kan: false, minuten: 45 }, { dag: 'za', kan: true, minuten: 150 },
    { dag: 'zo', kan: false, minuten: 45 },
  ];
  // Plan alsof het aan het begin van week 1 gemaakt is (laatste test: 4 dagen ervoor)
  const testDatum = plusDagen(start, -4);
  const plan = maakPlan({ profiel, beschikbaarheid, tempos: tp, vandaag: start, laatsteTestDatum: testDatum });

  vervangAlles({
    voorbeeld: true,
    profiel,
    beschikbaarheid,
    plan,
    testen: [{ datum: testDatum, afstandKm: 5, duurSec: VOORBEELD_TEST_SEC, soort: 'test', bron: 'voorbeeld' }],
    records: [{ afstandKm: 10, duurSec: 55 * 60 + 40, datum: plusDagen(start, -120), bron: 'voorbeeld' }],
  });

  // Loopjes voor alle looptrainingen vóór vandaag; één rustige loop in week 3 is gemist
  const rnd = willekeur(42);
  const loopjes = [];
  for (const week of plan.weken) {
    let gemist = week.nr === 3;
    for (const t of week.trainingen) {
      if (t.datum >= nu || t.type === 'kracht') continue;
      if (gemist && t.type === 'rustig') { gemist = false; continue; }
      const l = maakLoopje(t, tp, rnd);
      loopjes.push(l);
      t.status = 'gedaan';
      t.loopjeId = l.id;
    }
    // Krachttraining in het verleden telt als gedaan
    for (const t of week.trainingen) if (t.type === 'kracht' && t.datum < nu) t.status = 'gedaan';
  }
  voegToe(loopjes);
  zet('plan', plan); // opnieuw opslaan, nu met status 'gedaan'

  // Zwaarte en gevoel bij alle loopjes behalve het laatste (dat vraagt nog "hoe ging het?")
  const zwaarteVan = { rustig: 3, versnellingen: 4, lang: 5, drempel: 6, interval: 7 };
  zet('feedback', loopjes.slice(0, -1).map((l) => ({
    loopjeId: l.id,
    zwaarte: Math.min(10, (zwaarteVan[l.type] ?? 4) + Math.round(rnd())),
    gevoel: 3 + Math.round(rnd() * 2),
    opgeslagen: `${l.datum}T20:00:00.000Z`,
  })));
}
