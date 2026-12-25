// Plangenerator (SPEC 5.2). Pure rekenfuncties zonder opslag of scherm, zodat ze
// los te testen zijn (zie tests.js). Opslaan en aanpassen gebeurt in planbeheer.js.
//
// Een training bewaart het soort tempo (zone: rustig, drempel, interval, ...),
// niet de seconden. Het tempo wordt bij het tonen berekend uit het huidige niveau,
// zodat een nieuwe testloop alle komende trainingen automatisch bijwerkt.
import { plusDagen, maandagVan, dagenTussen, weekdagIndex } from './datum.js';
import { doelInfo } from './doelen.js';

export const REGELS = {
  groei: 1.10,            // weekvolume max +10% per week
  lichteWeekElke: 4,      // elke 4e week lichter
  lichteWeek: 0.80,       // ... met 20% minder
  langMax: 0.30,          // lange duurloop max 30% van het weekvolume
  langMaxBeperkt: 0.40,   // ... of max 40% van wat ze loopt als haar tijd het volume beperkt
  beperktOnder: 0.90,     // melding als het plan minder dan 90% van het doelvolume haalt
  langOpbouwVanafKm: 15,  // doelen vanaf 15 km (tot de marathon): eigen opbouw van de lange duurloop
  langGroei: 1.10,        // ... per keer max 10% verder dan de langste loop tot dan toe
  langPiekAandeel: 0.90,  // ... tot 90% van de wedstrijdafstand (halve: 19 km)
  langLicht: 0.75,        // ... in een lichte week 75% van de vorige lange duurloop
  langAfbouw: 0.60,       // ... bij het afbouwen 60% van de langste
  langZonderDoeltempoKm: 16, // vanaf deze afstand geen doeltempo in de lange duurloop
  tussendoelMinDagen: 14, // tussendoel minstens 2 weken voor de wedstrijd
  hardMax: 0.20,          // hooguit 20% van de looptijd hard (80/20)
  testMinWeken: 6,        // testloop in de eerste lichte week vanaf 6 weken na de vorige (lichte weken: elke 4e, dus ±6–9 weken)
  drempelMax: 0.10,       // drempelwerk max 10% van het weekvolume (Daniels)
  intervalMax: 0.08,      // intervalwerk max 8% van het weekvolume (Daniels)
  marathonLangMaxMin: 150, // lange duurloop bij marathon max 2,5 uur (Daniels)
  minStartKm: 8,          // startvolume als iemand (bijna) niet loopt
  minLoopKm: 3,           // kortste losse duurloop
  krachtMin: 20,
  stapAanpassing: 0.10,   // lichter/zwaarder: 10% per stap
  maxAanpassing: 2,       // ... maximaal 2 stappen
  standaardRustigSec: 420, // 7:00 /km als er nog geen tempo's zijn
};

// Versie van de planregels: verhogen als bestaande plannen opnieuw berekend moeten worden (zie planbeheer.js)
export const PLAN_REGELS = 2;

// Plafond weekvolume per doelafstand (gekozen: gangbare recreatieve schema's)
const PLAFOND_KM = [[5, 30], [10, 40], [21.0975, 50], [42.195, 65]];
// Minimaal aantal weken voor een verantwoord plan; korter = krap schema
const MIN_WEKEN = [[5, 6], [10, 8], [21.0975, 10], [42.195, 14]];
const MAX_LOOPDAGEN = { beginner: 3, regelmatig: 4, ervaren: 5 };
const KRACHT_PER_WEEK = { beginner: 1, regelmatig: 2, ervaren: 2 };

// Start to Run: [herhalingen, minuten lopen, minuten wandelen] per week, 3x per week
export const STR_SCHEMA = [
  [8, 1, 1.5], [7, 1.5, 1.5], [6, 2, 1.5], [5, 3, 1.5], [4, 4, 1.5],
  [3, 6, 1.5], [3, 8, 1], [2, 12, 1], [2, 14, 1], [1, 30, 0],
];

const HARD = new Set(['drempel', 'interval', 'lang', 'test', 'wedstrijd', 'doelblokken']);
// Doeltijd: vanaf deze afstand doeltempo in de lange duurloop, korter in doeltempo-blokken (zelfde grens als niveau.js)
const DOEL_LANG_VANAF_KM = 15;
export const isHard = (t) => HARD.has(t.type);
export const VARIANTEN = { drempel: 3, interval: 3 };
export const AANPASBAAR = new Set(['rustig', 'versnellingen', 'lang', 'drempel', 'interval', 'loopwandel', 'doelblokken']);

const rond = (km) => Math.round(km * 2) / 2;      // op 0,5 km
const omlaag = (km) => Math.floor(km * 2) / 2;    // op 0,5 km naar beneden (voor maxima)
const rond1 = (km) => Math.round(km * 10) / 10;   // op 0,1 km
const circ = (a, b) => { const d = Math.abs(a - b) % 7; return Math.min(d, 7 - d); };

let teller = 0;
const nieuwId = () => `t${Date.now().toString(36)}${(teller++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function interpoleer(tabel, x) {
  if (x <= tabel[0][0]) return tabel[0][1];
  for (let i = 1; i < tabel.length; i++) {
    const [x1, y1] = tabel[i - 1], [x2, y2] = tabel[i];
    if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return tabel.at(-1)[1];
}

export function plafondKm(afstandKm) {
  return Math.round(interpoleer(PLAFOND_KM, afstandKm));
}

export function minWeken(afstandKm) {
  for (const [a, w] of MIN_WEKEN) if (afstandKm <= a + 0.01) return w;
  return MIN_WEKEN.at(-1)[1];
}

// Tempo per zone in sec/km, voor duurschattingen. Zonder tempo's: schatting vanaf 7:00 rustig.
export function zoneTempo(zone, tempos) {
  const rustig = tempos ? (tempos.rustig[0] + tempos.rustig[1]) / 2 : REGELS.standaardRustigSec;
  switch (zone) {
    case 'drempel': return tempos?.drempel ?? rustig * 0.85;
    case 'interval': case 'test': return tempos?.interval ?? rustig * 0.78;
    case 'herhaling': return tempos?.herhaling ?? rustig * 0.75;
    case 'marathon': case 'wedstrijd': return tempos?.marathon ?? rustig * 0.9;
    case 'doel': return tempos?.doel ?? tempos?.marathon ?? rustig * 0.88;
    default: return rustig;
  }
}

// Geschatte duur in minuten
export function duurMin(t, tempos, voorspellingSec = null) {
  if (t.type === 'kracht') return REGELS.krachtMin;
  const sec = t.onderdelen.reduce((s, o) => {
    if (o.min != null) return s + o.min * 60;
    if (o.zone === 'wedstrijd' && voorspellingSec) return s + voorspellingSec;
    const herstel = o.herstelKm ?? 0;
    return s + (o.km - herstel) * zoneTempo(o.zone, tempos) + herstel * zoneTempo('rustig', tempos);
  }, 0);
  return Math.round(sec / 60);
}

const seg = (zone, km, label) => ({ zone, km: rond1(km), label });
const minLabel = (m) => `${String(m).replace('.', ',')} min`;
// Onderdeel met blokken en dribbelpauzes: herstelKm is het deel dat rustig gedribbeld wordt
const blokSeg = (zone, werkKm, herstelKm, label) => ({ ...seg(zone, werkKm + herstelKm, label), herstelKm: rond1(herstelKm) });

// Vult titel, onderdelen en afstand aan uit type, basisKm, variant en aanpassing.
// Wordt opnieuw aangeroepen na vervangen, lichter of zwaarder maken.
export function bouwTraining(t) {
  const stap = t.aanpassing ?? 0;
  const f = 1 + REGELS.stapAanpassing * stap;
  // schaal: tijdelijk minder na ziekte of blessure (0,5 = 50%), los van lichter/zwaarder
  const schaal = t.schaal ?? 1;
  const basis = (t.basisKm ?? 0) * schaal;
  const variant = t.variant ?? 0;
  let titel = t.titel;
  let onderdelen = [];

  switch (t.type) {
    case 'rustig':
      titel = 'Rustige duurloop';
      onderdelen = [seg('rustig', rond(basis * f), 'rustig')];
      break;
    case 'versnellingen': {
      const km = Math.max(2, rond(basis * f));
      titel = 'Duurloop met versnellingen';
      onderdelen = [seg('rustig', km - 0.5, 'rustig'), seg('herhaling', 0.5, `${km >= 6 ? 8 : 6}×20 s vlot`)];
      break;
    }
    case 'lang': {
      const totaal = rond(basis * f);
      if (t.doelKm) {
        // Doeltijd: het laatste stuk op doeltempo (max. de helft van de loop)
        const doel = Math.min(t.doelKm, omlaag(totaal / 2));
        titel = 'Lange duurloop met doeltempo';
        onderdelen = [seg('rustig', totaal - doel, 'rustig'), seg('doel', doel, 'doeltempo')];
      } else {
        titel = t.tussendoel ? t.titel : 'Lange duurloop';
        onderdelen = [seg('rustig', totaal, 'rustig')];
      }
      break;
    }
    case 'doelblokken': {
      // Blokken op doeltempo met dribbelpauze (half zo lang); lichter/zwaarder = 1 herhaling
      const werk = Math.max(1.6, basis);
      const lengte = t.blokKm ?? 1;
      const n = Math.max(2, Math.round(werk / lengte) + stap);
      titel = 'Doeltempo-blokken';
      onderdelen = [
        seg('rustig', 2, 'rustig'),
        blokSeg('doel', n * lengte, ((n - 1) * lengte) / 2, `${n}×${Math.round(lengte * 1000)} m doeltempo`),
        seg('rustig', 2, 'rustig'),
      ];
      break;
    }
    case 'drempel': {
      const kern = Math.max(1, rond(basis * f));
      const inUit = t.inUitKm ?? 2;
      let midden;
      // Bij blokken is lichter/zwaarder: één herhaling eraf of erbij per stap
      if (variant === 1) {
        const n = Math.max(1, Math.round(basis / 1.6) + stap);
        titel = 'Tempoblokken';
        midden = blokSeg('drempel', n * 1.6, (n - 1) * 0.2, `${n}×1,6 km tempo`);
      } else if (variant === 2) {
        const n = Math.max(1, Math.round(basis) + stap);
        titel = 'Tempoblokken';
        midden = blokSeg('drempel', n, (n - 1) * 0.2, `${n}×1 km tempo`);
      } else {
        titel = 'Tempoloop';
        midden = seg('drempel', kern, 'tempo');
      }
      onderdelen = [seg('rustig', inUit, 'rustig'), midden, seg('rustig', inUit, 'rustig')];
      break;
    }
    case 'interval': {
      // Lichter/zwaarder: één herhaling eraf of erbij per stap
      const werk = Math.max(1.6, basis);
      const lengte = [0.8, 1, 1.2][variant];
      const n = Math.max(2, Math.round(werk / lengte) + stap);
      titel = 'Intervaltraining';
      onderdelen = [
        seg('rustig', 2, 'rustig'),
        blokSeg('interval', n * lengte, ((n - 1) * lengte) / 2, `${n}×${Math.round(lengte * 1000)} m`),
        seg('rustig', 2, 'rustig'),
      ];
      break;
    }
    case 'test':
      titel = 'Testloop';
      onderdelen = [seg('rustig', 2, 'inlopen'), seg('test', 5, '5 km test'), seg('rustig', 1.5, 'uitlopen')];
      break;
    case 'wedstrijd':
      onderdelen = [seg('wedstrijd', t.basisKm, 'wedstrijd')];
      break;
    case 'kracht':
      titel = 'Krachttraining';
      break;
    case 'loopwandel': {
      const [basisN, loop, wandel] = t.schema;
      const n = Math.max(1, Math.round(basisN * schaal) + stap);
      titel = n === 1 && wandel === 0 ? `${loop} minuten lopen` : 'Lopen en wandelen';
      const midden = wandel === 0
        ? { zone: 'loopwandel', min: loop * n, label: `${minLabel(loop * n)} lopen` }
        : { zone: 'loopwandel', min: n * (loop + wandel), label: `${n}× ${minLabel(loop)} lopen, ${minLabel(wandel)} wandelen` };
      onderdelen = [{ zone: 'wandel', min: 5, label: 'wandelen' }, midden, { zone: 'wandel', min: 5, label: 'wandelen' }];
      break;
    }
    default:
      break;
  }

  const kms = onderdelen.filter((o) => o.km != null);
  const afstandKm = kms.length ? rond1(kms.reduce((s, o) => s + o.km, 0)) : 0;
  return { ...t, titel, onderdelen, afstandKm };
}

function training(velden) {
  return bouwTraining({
    id: nieuwId(), variant: 0, aanpassing: 0, vast: false, status: 'gepland', loopjeId: null, ...velden,
  });
}

// Vaste dagen per week, op basis van beschikbaarheid en ervaring
export function weekIndeling(beschikbaarheid, ervaring) {
  const min = beschikbaarheid.map((d) => (d.kan ? Number(d.minuten) || 0 : 0));
  const beschikbaar = [0, 1, 2, 3, 4, 5, 6].filter((i) => beschikbaarheid[i].kan);
  if (!beschikbaar.length) return null;

  // Lange duurloop: dag met de meeste minuten (bij gelijk: later in de week)
  const lang = beschikbaar.reduce((b, i) => (min[i] > min[b] || (min[i] === min[b] && i > b) ? i : b));
  // Kwaliteit: minstens 48 uur van de lange duurloop, zo ver mogelijk ervandaan
  const kandidaten = beschikbaar.filter((i) => i !== lang && circ(i, lang) >= 2);
  const score = (i) => circ(i, lang) * 1000 + min[i];
  const kwaliteit = kandidaten.length ? kandidaten.reduce((b, i) => (score(i) > score(b) ? i : b)) : null;

  const sleutels = [lang, kwaliteit].filter((x) => x != null);
  const dagVoor = new Set(sleutels.map((s) => (s + 6) % 7));

  // Vanaf 4 dagen krijgt kracht een eigen dag (keuze gebruiker, december 2026): eerst een dag
  // die niet vóór een sleuteltraining valt, de kortste eerst. Valt elke vrije dag vóór een
  // sleuteltraining, dan de dag vóór de kwaliteitstraining (nooit vóór de lange duurloop).
  const kracht = [];
  const vrij = beschikbaar.filter((i) => !sleutels.includes(i) && min[i] >= REGELS.krachtMin);
  if (beschikbaar.length >= 4 && vrij.length) {
    const kortsteEerst = (a, b) => min[a] - min[b] || a - b;
    const veilig = vrij.filter((i) => !dagVoor.has(i)).sort(kortsteEerst);
    const voorKwaliteit = kwaliteit != null ? vrij.filter((i) => i === (kwaliteit + 6) % 7) : [];
    const eigenDag = veilig[0] ?? voorKwaliteit[0];
    if (eigenDag != null) kracht.push(eigenDag);
  }

  const max = MAX_LOOPDAGEN[ervaring] ?? 4;
  const aantalRustig = Math.max(0, max - 1 - (kwaliteit != null ? 1 : 0));
  const rustig = beschikbaar
    .filter((i) => i !== lang && i !== kwaliteit && !kracht.includes(i))
    .sort((a, b) => min[b] - min[a])
    .slice(0, aantalRustig)
    .sort((a, b) => a - b);

  // (Overige) krachttraining: niet op of de dag vóór een sleuteltraining; liefst een dag zonder loop
  const kandidatenKracht = beschikbaar
    .filter((i) => !sleutels.includes(i) && !dagVoor.has(i) && !kracht.includes(i))
    .sort((a, b) => (rustig.includes(a) - rustig.includes(b)) || (min[b] - min[a]));
  for (const i of kandidatenKracht) {
    if (kracht.length >= (KRACHT_PER_WEEK[ervaring] ?? 1)) break;
    if (kracht.some((k) => circ(k, i) < 2)) continue;
    if (rustig.includes(i) && min[i] < REGELS.krachtMin + 20) continue;
    kracht.push(i);
  }
  return { lang, kwaliteit, rustig, kracht: kracht.sort((a, b) => a - b), minuten: min };
}

// Aandeel harde looptijd in een lijst trainingen (SPEC: ±80% rustig, 20% hard)
const HARDE_ZONES = new Set(['drempel', 'interval', 'herhaling', 'test', 'doel']);
function hardAandeel(lijst, tempos) {
  let totaal = 0, hard = 0;
  for (const t of lijst) {
    for (const o of t.onderdelen ?? []) {
      const sec = o.min != null ? o.min * 60 : (o.km ?? 0) * zoneTempo(o.zone, tempos);
      totaal += sec;
      if (HARDE_ZONES.has(o.zone)) hard += sec;
    }
  }
  return totaal ? hard / totaal : 0;
}

export function fasesVoor(n, krap) {
  const taper = Math.min(n, n >= 10 ? 2 : 1);
  const rest = n - taper;
  const basis = krap ? 0 : Math.floor(rest / 3);
  const opbouw = Math.floor((rest - basis) / 2);
  const specifiek = rest - basis - opbouw;
  return [
    ...Array(basis).fill('basis'), ...Array(opbouw).fill('opbouw'),
    ...Array(specifiek).fill('specifiek'), ...Array(taper).fill('afbouwen'),
  ];
}

// Doelvolume per week (km). Weken vóór startIdx blijven leeg (null).
function weekVolumes(n, startIdx, startKm, piekKm, fases) {
  const vol = Array(n).fill(null);
  let opbouw = startKm;
  for (let i = startIdx; i < n; i++) {
    if (fases[i] === 'afbouwen') {
      vol[i] = rond(opbouw * (i === n - 1 ? 0.5 : 0.7));
      continue;
    }
    if ((i + 1) % REGELS.lichteWeekElke === 0 && i !== startIdx) {
      vol[i] = rond(opbouw * REGELS.lichteWeek);
      continue;
    }
    if (i !== startIdx) opbouw = Math.min(piekKm, opbouw * REGELS.groei);
    vol[i] = rond(opbouw);
  }
  return vol;
}

// Heeft dit doel een eigen opbouw van de lange duurloop? (Marathon houdt zijn eigen grens van 2,5 uur.)
export const heeftLangeOpbouw = (afstandKm) => afstandKm >= REGELS.langOpbouwVanafKm && afstandKm < 42;

// Lengte van de lange duurloop per week (km), los van het weekvolume (akkoord Kaz, december 2026).
// Per keer hooguit 10% verder dan de langste loop tot dan toe, en niet sneller dan nodig om op tijd
// bij de piek te zijn. Een tussendoel telt als de lange duurloop van die week; daarna bouwt het verder.
export function langeOpbouw({ n, startIdx, fases, startKm, piekKm, tussenIdx = -1, tussenKm = null }) {
  const km = Array(n).fill(null);
  const licht = (i) => (i + 1) % REGELS.lichteWeekElke === 0 && i !== startIdx;
  let langste = Math.max(REGELS.minLoopKm, startKm);
  let sprong = false; // tussendoel is meer dan 10% verder dan de langste loop ervoor

  const bouw = (van, tot, doel, eersteIsStart) => {
    const weken = [];
    for (let i = van; i < tot; i++) if (fases[i] !== 'afbouwen' && !licht(i)) weken.push(i);
    const begin = Math.min(langste, doel);
    const stappen = weken.length - (eersteIsStart ? 1 : 0);
    const factor = stappen > 0 ? Math.min(REGELS.langGroei, (doel / begin) ** (1 / stappen)) : 1;
    let nu = begin;
    for (let i = van; i < tot; i++) {
      if (fases[i] === 'afbouwen') continue;
      if (licht(i)) { km[i] = nu * REGELS.langLicht; continue; }
      if (!(eersteIsStart && i === weken[0])) nu *= factor;
      km[i] = nu;
    }
    if (weken.length) langste = Math.max(langste, nu);
    return nu;
  };

  const metTussendoel = tussenIdx >= startIdx && tussenKm;
  if (metTussendoel) {
    const voor = bouw(startIdx, tussenIdx, Math.min(piekKm, tussenKm / REGELS.langGroei), true);
    sprong = tussenKm > Math.max(voor, startKm) * REGELS.langGroei + 0.5;
    km[tussenIdx] = tussenKm;
    langste = Math.max(langste, tussenKm);
    bouw(tussenIdx + 1, n, piekKm, false);
  } else {
    bouw(startIdx, n, piekKm, true);
  }
  const top = Math.max(...km.filter((x) => x != null), REGELS.minLoopKm);
  for (let i = startIdx; i < n; i++) if (fases[i] === 'afbouwen' && i !== tussenIdx) km[i] = Math.min(top, piekKm) * REGELS.langAfbouw;
  return { km: km.map((x, i) => (x == null || i === tussenIdx ? x : Math.max(REGELS.minLoopKm, Math.floor(x * 2 + 1e-6) / 2))), sprong };
}

function startToRun({ profiel, beschikbaarheid, vandaag, planStart }) {
  const min = beschikbaarheid.map((d) => (d.kan ? Number(d.minuten) || 0 : 0));
  const beschikbaar = [0, 1, 2, 3, 4, 5, 6].filter((i) => beschikbaarheid[i].kan);
  // Kies 3 dagen zo goed mogelijk verspreid over de week
  let beste = beschikbaar.slice(0, 3);
  let besteScore = -1;
  for (let a = 0; a < beschikbaar.length; a++) {
    for (let b = a + 1; b < beschikbaar.length; b++) {
      for (let c = b + 1; c < beschikbaar.length; c++) {
        const d = [beschikbaar[a], beschikbaar[b], beschikbaar[c]];
        const spreiding = Math.min(circ(d[0], d[1]), circ(d[1], d[2]), circ(d[0], d[2]));
        const s = spreiding * 10000 + d.reduce((x, i) => x + min[i], 0);
        if (s > besteScore) { besteScore = s; beste = d; }
      }
    }
  }
  const krachtDag = beschikbaar.find((i) => !beste.includes(i));
  const weken = STR_SCHEMA.map((schema, i) => {
    const start = plusDagen(planStart, i * 7);
    const trainingen = beste.map((d) => training({ datum: plusDagen(start, d), type: 'loopwandel', sleutel: false, schema }));
    if (krachtDag != null) trainingen.push(training({ datum: plusDagen(start, krachtDag), type: 'kracht', sleutel: false }));
    const [n, loop] = schema;
    return {
      nr: i + 1, fase: 'str', start, doelKm: null,
      omschrijving: n === 1 ? `${loop} min aaneen` : `${n}× ${minLabel(loop)} lopen`,
      trainingen: trainingen.filter((t) => t.datum >= vandaag).sort((x, y) => x.datum.localeCompare(y.datum)),
    };
  });
  return {
    doel: { ...profiel.doel }, wedstrijdDatum: null, start: planStart, gemaakt: vandaag, krap: false,
    waarschuwing: beschikbaar.length < 3 ? 'Je kunt minder dan 3 dagen per week. Het schema gaat uit van 3 keer per week; het duurt dan langer voordat je 30 minuten loopt.' : null,
    piekKm: null, weken,
  };
}

// Maakt een plan van planStart (maandag) tot de wedstrijd. Alleen trainingen vanaf
// 'vandaag' worden gemaakt; eerdere weken blijven leeg (zie herbereken).
export function maakPlan({ profiel, beschikbaarheid, tempos = null, vandaag, start = null, startKm = null, laatsteTestDatum = null, weekAfwijkingen = {}, langsteLoopKm = null }) {
  const planStart = start ?? maandagVan(vandaag);
  if (profiel.doel.type === 'str') return startToRun({ profiel, beschikbaarheid, vandaag, planStart });

  const afstandKm = profiel.doel.afstandKm;
  const raceDatum = profiel.wedstrijdDatum;
  const n = Math.max(1, Math.floor(dagenTussen(planStart, maandagVan(raceDatum)) / 7) + 1);
  const nodig = minWeken(afstandKm);
  const krap = n < nodig;
  const fases = fasesVoor(n, krap);
  const startIdx = Math.min(n - 1, Math.max(0, Math.floor(dagenTussen(planStart, maandagVan(vandaag)) / 7)));
  const beginKm = startKm ?? Math.max(Number(profiel.kmPerWeek) || 0, REGELS.minStartKm);
  const piekKm = Math.max(plafondKm(afstandKm), beginKm);
  const volumes = weekVolumes(n, startIdx, beginKm, piekKm, fases);
  const standaardIndeling = weekIndeling(beschikbaarheid, profiel.ervaring);
  const rustigTempo = zoneTempo('rustig', tempos);
  const isMarathonOfLanger = afstandKm >= 42;

  // Tussendoel: een loop onderweg naar het hoofddoel, voluit (wedstrijd) of als training
  const tussen = geldigTussendoel(profiel) && profiel.tussendoel.datum >= planStart ? profiel.tussendoel : null;
  const tussenIdx = tussen ? Math.floor(dagenTussen(planStart, maandagVan(tussen.datum)) / 7) : -1;
  const eigenLang = heeftLangeOpbouw(afstandKm);
  let langPiek = rond(afstandKm * REGELS.langPiekAandeel);
  if (afstandKm > 25) langPiek = Math.min(langPiek, omlaag((REGELS.marathonLangMaxMin * 60) / rustigTempo));
  const opbouwLang = eigenLang ? langeOpbouw({
    n, startIdx, fases, startKm: langsteLoopKm ?? beginKm * REGELS.langMax, piekKm: langPiek, tussenIdx, tussenKm: tussen?.afstandKm,
  }) : null;

  let testNodig = !!profiel.startMetTestloop;
  let vorigeTest = laatsteTestDatum ?? planStart;
  let specifiekTeller = 0;

  const weken = [];
  for (let i = 0; i < n; i++) {
    const weekStart = plusDagen(planStart, i * 7);
    const week = { nr: i + 1, fase: fases[i], start: weekStart, doelKm: volumes[i], trainingen: [] };
    weken.push(week);
    // Afwijkende week (zelf aangepast): eigen dagen en minuten, en eventueel een loop erbij of eraf
    const afwijking = weekAfwijkingen?.[weekStart] ?? null;
    if (afwijking) week.afwijking = afwijking;
    const indeling = afwijking?.beschikbaarheid ? weekIndeling(afwijking.beschikbaarheid, profiel.ervaring) : standaardIndeling;
    if (i < startIdx || !indeling) continue;

    const fase = fases[i];
    const vol = volumes[i];
    const datumVan = (d) => plusDagen(weekStart, d);
    const krachtOp = (d) => indeling.kracht.includes(d);
    const maxKm = (d) => omlaag(Math.max(0, ((indeling.minuten[d] - (krachtOp(d) ? REGELS.krachtMin : 0)) * 60) / rustigTempo));
    const lijst = [];
    const isRaceWeek = raceDatum <= plusDagen(weekStart, 6);
    const isTussenWeek = i === tussenIdx && !isRaceWeek;
    // Dagen sinds (positief) of tot (negatief) het tussendoel; na voluit een week, na een training 2 dagen niets zwaars
    const naTussen = (d) => (tussen ? dagenTussen(tussen.datum, datumVan(d)) : null);
    const herstelt = (d) => tussen && naTussen(d) > 0 && naTussen(d) <= (tussen.voluit ? 7 : 2);

    if (isRaceWeek) {
      const raceIdx = weekdagIndex(raceDatum);
      lijst.push(training({ datum: raceDatum, type: 'wedstrijd', sleutel: true, basisKm: afstandKm, titel: doelInfo(profiel)?.naam ?? 'Wedstrijd' }));
      if (indeling.kwaliteit != null && indeling.kwaliteit <= raceIdx - 3) {
        lijst.push(training({ datum: datumVan(indeling.kwaliteit), type: 'drempel', sleutel: false, basisKm: 2, inUitKm: 1.5 }));
      }
      const rustigeDagen = [...indeling.rustig, indeling.lang]
        .filter((d) => d < raceIdx - 1 && d !== indeling.kwaliteit)
        .sort((a, b) => a - b).slice(0, 2);
      for (const d of rustigeDagen) {
        const km = rond(Math.min(5, Math.max(REGELS.minLoopKm, piekKm * 0.12), maxKm(d)));
        if (km >= REGELS.minLoopKm) lijst.push(training({ datum: datumVan(d), type: 'rustig', sleutel: false, basisKm: km }));
      }
    } else if (isTussenWeek) {
      // Tussendoel vervangt de lange duurloop en de kwaliteitstraining; de rest is rustig,
      // met een rustdag ervoor en erna
      lijst.push(training({
        datum: tussen.datum, type: tussen.voluit ? 'wedstrijd' : 'lang', sleutel: true, tussendoel: true,
        basisKm: tussen.afstandKm, titel: `${String(tussen.afstandKm).replace('.', ',')} km tussendoel`,
      }));
      const dagen = [...new Set([...indeling.rustig, indeling.kwaliteit, indeling.lang])]
        .filter((d) => d != null && Math.abs(naTussen(d)) > 1 && maxKm(d) >= REGELS.minLoopKm)
        .sort((a, b) => a - b).slice(0, indeling.rustig.length + 1);
      const rest = Math.max(REGELS.minLoopKm * dagen.length, vol - tussen.afstandKm);
      for (const d of dagen) {
        const km = Math.max(REGELS.minLoopKm, rond(Math.min(rest / dagen.length, 8, maxKm(d))));
        lijst.push(training({ datum: datumVan(d), type: 'rustig', sleutel: false, basisKm: km }));
      }
      for (const d of indeling.kracht) if (naTussen(d) <= -3 || naTussen(d) >= 2) lijst.push(training({ datum: datumVan(d), type: 'kracht', sleutel: false }));
    } else {
      // Lange duurloop: voorlopig 30% van het doelvolume (wordt hieronder zo nodig ingekort)
      let langKm = Math.min(vol * REGELS.langMax, maxKm(indeling.lang));
      if (isMarathonOfLanger) langKm = Math.min(langKm, (REGELS.marathonLangMaxMin * 60) / rustigTempo);
      langKm = Math.max(REGELS.minLoopKm, omlaag(langKm));
      if (eigenLang) {
        // Eigen opbouw. De minuten van die dag tellen niet als grens (ze plant er tijd voor; het
        // Plan-scherm noemt de duur), behalve in een week waarvoor ze zelf minuten heeft ingevuld.
        langKm = opbouwLang.km[i];
        if (afwijking?.beschikbaarheid) langKm = Math.max(REGELS.minLoopKm, Math.min(langKm, maxKm(indeling.lang)));
        // Vlak voor of na het tussendoel: kort houden
        const afstandTot = naTussen(indeling.lang);
        if (tussen && ((afstandTot < 0 && afstandTot > -5) || (afstandTot > 0 && afstandTot < 3))) langKm = Math.min(langKm, 8);
      }

      // Kwaliteitstraining
      let kwaliteitKm = 0;
      let doelWeek = false; // week met doeltempo-werk (alleen met doeltijd)
      const rustigeDagen = [...indeling.rustig];
      if (indeling.kwaliteit != null) {
        if (fase === 'basis' || herstelt(indeling.kwaliteit) || (tussen && naTussen(indeling.kwaliteit) < 0 && naTussen(indeling.kwaliteit) > -3)) {
          rustigeDagen.push(indeling.kwaliteit); // basisfase: duurloop met versnellingen
        } else {
          let soort = fase === 'specifiek' && specifiekTeller++ % 2 === 0 ? 'interval' : 'drempel';
          // Doeltijd: in de intervalweken van de specifieke fase doeltempo-werk (keuze gebruiker, december 2026).
          // Doel vanaf 15 km: stuk op doeltempo in de lange duurloop; korter: intervallen worden doeltempo-blokken.
          if (soort === 'interval' && profiel.doeltijdSec) {
            doelWeek = true;
            // Is de lange duurloop al ver (vanaf 16 km), dan blijft die rustig en komt het doeltempo in blokken.
            if (afstandKm < DOEL_LANG_VANAF_KM || (eigenLang && langKm >= REGELS.langZonderDoeltempoKm)) soort = 'doelblokken';
          }
          let kern = soort !== 'drempel'
            ? Math.max(1.6, vol * REGELS.intervalMax)
            : Math.max(1.5, rond(vol * REGELS.drempelMax));
          let t = training({
            datum: datumVan(indeling.kwaliteit), type: soort, sleutel: true, basisKm: kern,
            ...(soort === 'doelblokken' ? { blokKm: afstandKm < 8 ? 0.8 : 1 } : {}),
          });
          // Past de training niet in de beschikbare minuten: eerst in/uitlopen korter, dan de kern
          const minuten = indeling.minuten[indeling.kwaliteit] - (krachtOp(indeling.kwaliteit) ? REGELS.krachtMin : 0);
          while (duurMin(t, tempos) > minuten && kern > 1) {
            if (soort === 'drempel' && (t.inUitKm ?? 2) > 1.5) t = bouwTraining({ ...t, inUitKm: 1.5 });
            else { kern = Math.max(1, kern - 0.5); t = bouwTraining({ ...t, basisKm: kern }); }
          }
          lijst.push(t);
          kwaliteitKm = t.afstandKm;
        }
      }

      // Rustige duurlopen vullen de rest van het volume, nooit langer dan de lange duurloop
      const rest = Math.max(0, vol - langKm - kwaliteitKm);
      const dagen = rustigeDagen
        .filter((d) => maxKm(d) >= REGELS.minLoopKm)
        .sort((a, b) => (b === indeling.kwaliteit) - (a === indeling.kwaliteit) || indeling.minuten[b] - indeling.minuten[a]);
      const aantal = Math.min(dagen.length, Math.floor(rest / REGELS.minLoopKm));
      const rustigeLopen = dagen.slice(0, aantal).map((d) => ({ d, km: rond(Math.min(rest / aantal, langKm, maxKm(d))) }));

      // Twee grenzen die elkaar beïnvloeden, dus herhalen tot beide kloppen:
      // - lange duurloop max 40% van wat ze werkelijk loopt (keuze gebruiker, december 2026);
      // - 80/20: hooguit 20% van de looptijd hard; anders de kern van de kwaliteitstraining inkorten.
      const kwalIdx = lijst.findIndex((t) => ['drempel', 'interval', 'doelblokken'].includes(t.type));
      const doelKm = doelWeek && afstandKm >= DOEL_LANG_VANAF_KM && !(eigenLang && langKm >= REGELS.langZonderDoeltempoKm) ? Math.max(1, Math.min(5, omlaag(langKm * 0.2))) : null;
      const weekLijst = () => [
        ...lijst,
        training({ datum: datumVan(indeling.lang), type: 'lang', sleutel: true, basisKm: langKm, ...(doelKm ? { doelKm } : {}) }),
        ...rustigeLopen.filter((r) => r.km >= REGELS.minLoopKm)
          .map(({ d, km }) => training({ datum: datumVan(d), type: fase === 'basis' && d === indeling.kwaliteit ? 'versnellingen' : 'rustig', sleutel: false, basisKm: km })),
      ];
      for (let poging = 0; poging < 8; poging++) {
        const overigKm = (kwalIdx >= 0 ? lijst[kwalIdx].afstandKm : 0) + rustigeLopen.reduce((s, r) => s + r.km, 0);
        const maxLang = (REGELS.langMaxBeperkt / (1 - REGELS.langMaxBeperkt)) * overigKm;
        let veranderd = false;
        if (!eigenLang && langKm > maxLang + 0.01 && langKm > REGELS.minLoopKm) {
          langKm = Math.max(REGELS.minLoopKm, omlaag(maxLang));
          for (const r of rustigeLopen) r.km = Math.min(r.km, langKm);
          veranderd = true;
        }
        if (kwalIdx >= 0 && hardAandeel(weekLijst(), tempos) > REGELS.hardMax && lijst[kwalIdx].basisKm > 1) {
          const kleiner = bouwTraining({ ...lijst[kwalIdx], basisKm: Math.max(1, lijst[kwalIdx].basisKm - 0.5) });
          if (kleiner.afstandKm !== lijst[kwalIdx].afstandKm || kleiner.basisKm !== lijst[kwalIdx].basisKm) veranderd = true;
          lijst[kwalIdx] = kleiner;
        }
        if (!veranderd) break;
      }
      lijst.splice(0, lijst.length, ...weekLijst());

      for (const d of indeling.kracht) lijst.push(training({ datum: datumVan(d), type: 'kracht', sleutel: false }));

      // Minder of meer trainen deze week (keuze gebruiker, december 2026):
      // minder = de kortste rustige loop vervalt; meer = een extra rustige loop op een vrije dag
      if (afwijking?.extra === -1) {
        const rustige = lijst.filter((t) => t.type === 'rustig' || t.type === 'versnellingen' || t.type === 'loopwandel');
        const kortste = rustige.sort((a, b) => a.afstandKm - b.afstandKm)[0];
        if (kortste) lijst.splice(lijst.indexOf(kortste), 1);
        else week.extraNietGelukt = true;
      }
      if (afwijking?.extra === 1) {
        const loopOp = (d) => lijst.some((t) => t.datum === datumVan(d) && t.type !== 'kracht');
        const vrijeDag = [0, 1, 2, 3, 4, 5, 6]
          .filter((d) => indeling.minuten[d] > 0 && !loopOp(d) && maxKm(d) >= REGELS.minLoopKm)
          .sort((a, b) => krachtOp(a) - krachtOp(b) || indeling.minuten[b] - indeling.minuten[a])[0];
        if (vrijeDag != null) {
          const rustigeKm = lijst.filter((t) => t.type === 'rustig').map((t) => t.afstandKm);
          const km = rustigeKm.length ? rustigeKm.reduce((a, b) => a + b, 0) / rustigeKm.length : Math.max(REGELS.minLoopKm, vol * 0.15);
          lijst.push(training({ datum: datumVan(vrijeDag), type: 'rustig', sleutel: false, basisKm: Math.max(REGELS.minLoopKm, rond(Math.min(km, maxKm(vrijeDag)))) }));
        } else {
          week.extraNietGelukt = true;
        }
      }
    }

    // Testloop: als eerste sleuteltraining zonder (recente) prestatie, en daarna elke ±8 weken
    // in de lichte week die het dichtst bij 8 weken na de vorige test ligt (nooit bij het afbouwen)
    let trainingen = lijst.filter((t) => t.datum >= vandaag && t.datum <= raceDatum);
    const isLichteWeek = (i + 1) % REGELS.lichteWeekElke === 0;
    if (!testNodig && isLichteWeek && fase !== 'afbouwen' && !isRaceWeek
      && dagenTussen(vorigeTest, weekStart) >= REGELS.testMinWeken * 7) {
      testNodig = true;
    }
    if (isTussenWeek && tussen.voluit) { testNodig = false; vorigeTest = tussen.datum; } // telt als test
    // Rond het tussendoel geen testloop: niet in die week, en niet binnen 3 dagen erna
    if (testNodig && !isRaceWeek && !isTussenWeek) {
      const plek = [indeling.kwaliteit, ...indeling.rustig, indeling.lang]
        .filter((d) => d != null && !(tussen && Math.abs(naTussen(d)) <= 3)
          && !(eigenLang && d !== indeling.lang && circ(d, indeling.lang) < 2)).map(datumVan).find((dat) => dat >= vandaag);
      if (plek) {
        trainingen = trainingen.filter((t) => t.datum !== plek);
        trainingen.push(training({ datum: plek, type: 'test', sleutel: true }));
        testNodig = false;
        vorigeTest = plek;
      }
    }
    week.trainingen = trainingen.sort((a, b) => a.datum.localeCompare(b.datum));
    // Haalt deze week het doelvolume niet door te weinig beschikbare tijd?
    const geplandKm = lijst.filter((t) => t.type !== 'kracht').reduce((s, t) => s + t.afstandKm, 0);
    week.beperkt = !isRaceWeek && geplandKm < vol * REGELS.beperktOnder;
  }

  return {
    doel: { ...profiel.doel }, wedstrijdDatum: raceDatum, start: planStart, gemaakt: vandaag, krap,
    regels: PLAN_REGELS,
    lang: eigenLang ? langInfo({ weken, opbouwLang, langPiek, tussen, vandaag, tempos, standaardIndeling, langsteLoopKm }) : null,
    waarschuwing: krap
      ? `Krap schema: voor deze afstand is minstens ${nodig} weken aan te raden, je hebt er ${n}. De basisfase vervalt en het volume groeit minder ver.`
      : (!standaardIndeling ? 'Je hebt geen dagen aangegeven waarop je kunt lopen.' : null),
    piekKm, weken,
  };
}

// Een tussendoel telt alleen als het volledig is ingevuld en ruim voor de wedstrijd ligt
export function geldigTussendoel(profiel) {
  const t = profiel?.tussendoel;
  return !!(t?.afstandKm && t.datum && profiel.wedstrijdDatum
    && dagenTussen(t.datum, profiel.wedstrijdDatum) >= REGELS.tussendoelMinDagen);
}

// Gegevens over de lange duurlopen voor de uitleg op het Plan-scherm
function langInfo({ weken, opbouwLang, langPiek, tussen, vandaag, tempos, standaardIndeling, langsteLoopKm }) {
  const lange = weken.flatMap((w) => w.trainingen).filter((t) => t.type === 'lang' && t.datum >= vandaag);
  // In de afbouwweken valt er niets meer op te bouwen, dus ook niets uit te leggen
  if (!lange.length || !weken.some((w) => w.fase !== 'afbouwen' && plusDagen(w.start, 6) >= vandaag)) return null;
  const langste = lange.reduce((a, b) => (b.afstandKm > a.afstandKm ? b : a));
  return {
    langsteKm: Math.max(langste.afstandKm, Math.min(langsteLoopKm ?? 0, langPiek)), duurMin: duurMin(langste, tempos), doelKm: langPiek,
    dagMinuten: standaardIndeling?.minuten[standaardIndeling.lang] ?? null,
    sprong: opbouwLang.sprong && tussen?.datum >= vandaag, startBekend: langsteLoopKm != null,
  };
}

const zelfdeDoel = (plan, profiel) =>
  plan.doel?.type === profiel.doel.type
  && plan.doel?.afstandKm === profiel.doel.afstandKm
  && (plan.wedstrijdDatum ?? null) === (profiel.wedstrijdDatum ?? null);

// Werkt een bestaand plan bij vanaf vandaag (na een profiel- of beschikbaarheidswijziging).
// Blijft staan: weken in het verleden, trainingen vóór vandaag, voltooide en vastgezette trainingen.
// Ander doel of andere wedstrijddatum: helemaal nieuw plan.
export function herbereken(oud, context) {
  if (!oud || !zelfdeDoel(oud, context.profiel)) return maakPlan(context);
  const { vandaag, beschikbaarheid, tempos } = context;
  const huidig = oud.weken.find((w) => vandaag >= w.start && vandaag <= plusDagen(w.start, 6));
  const nieuw = maakPlan({ ...context, start: oud.start, startKm: huidig?.doelKm ?? null });
  const dezeMaandag = maandagVan(vandaag);
  const isLoop = (t) => t.type !== 'kracht';

  // Alle trainingen die al vastliggen (over alle weken), voor de controle op harde buren
  const definitief = [];
  const hardNaast = (datum) => definitief.some((t) => isHard(t) && Math.abs(dagenTussen(t.datum, datum)) === 1);
  const loopOp = (datum) => definitief.some((t) => isLoop(t) && t.datum === datum);

  // Zoek voor een verdrongen sleuteltraining een vrije, veilige dag in dezelfde week
  function verplaats(t, weekStart) {
    const opties = [0, 1, 2, 3, 4, 5, 6]
      .map((i) => ({ i, datum: plusDagen(weekStart, i) }))
      .filter(({ i, datum }) => datum >= vandaag && beschikbaarheid[i].kan && !loopOp(datum) && !hardNaast(datum)
        && ((t.type === 'lang' && nieuw.lang) || duurMin(t, tempos) <= beschikbaarheid[i].minuten))
      .sort((a, b) => beschikbaarheid[b.i].minuten - beschikbaarheid[a.i].minuten);
    return opties.length ? { ...t, datum: opties[0].datum } : null;
  }

  nieuw.weken = nieuw.weken.map((w) => {
    const oudeWeek = oud.weken.find((o) => o.start === w.start);
    if (oudeWeek && w.start < dezeMaandag) { definitief.push(...oudeWeek.trainingen); return oudeWeek; }
    if (!oudeWeek) { definitief.push(...w.trainingen); return w; }

    const behouden = oudeWeek.trainingen.filter((t) => t.datum < vandaag || t.status === 'gedaan' || t.vast);
    definitief.push(...behouden);
    // Een sleuteltraining die deze week al gedaan of vastgezet is, komt er niet nog eens bij
    const alGeregeld = new Set(behouden.filter((t) => t.sleutel).map((t) => t.type));
    const lijst = [...behouden];
    const kandidaten = w.trainingen
      .filter((t) => t.tussendoel || !(t.sleutel && alGeregeld.has(t.type)))
      .sort((a, b) => !!b.tussendoel - !!a.tussendoel || b.sleutel - a.sleutel); // sleuteltrainingen eerst een plek geven
    for (const t of kandidaten) {
      const botst = (isLoop(t) && loopOp(t.datum)) || (isHard(t) && hardNaast(t.datum))
        || (!isLoop(t) && definitief.some((x) => x.datum === t.datum && x.type === 'kracht'));
      const geplaatst = !botst || t.tussendoel ? t : // het tussendoel ligt vast op zijn datum
        (t.sleutel ? verplaats(t, w.start) : null);
      if (geplaatst) { lijst.push(geplaatst); definitief.push(geplaatst); }
    }
    return { ...w, trainingen: lijst.sort((a, b) => a.datum.localeCompare(b.datum)) };
  });
  return nieuw;
}
