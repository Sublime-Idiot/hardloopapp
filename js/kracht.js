// Krachtoefeningen voor hardlopers: twee routines (A en B) zonder materiaal, ±20 minuten.
// Afwisselend A en B; elke 4 weken iets zwaarder (keuze gebruiker, december 2026).
// Herhalingen per been/kant staan in de omschrijving ("per been").

export const ROUTINES = {
  A: [
    { naam: 'Squat', herhalingen: 12, uitleg: 'Voeten op heupbreedte. Zak door je knieën alsof je op een stoel gaat zitten, rug recht, knieën in de richting van je tenen. Kom rustig omhoog.', makkelijker: 'Zak tot op een stoel en sta weer op.' },
    { naam: 'Uitvalspas', herhalingen: 8, perKant: 'per been', uitleg: 'Stap een grote pas naar voren en zak tot beide knieën ongeveer een hoek van 90 graden maken. Duw je terug naar de start.', makkelijker: 'Kleinere pas en minder diep zakken; houd je vast aan een stoel.' },
    { naam: 'Bil-brug', herhalingen: 12, uitleg: 'Op je rug, knieën gebogen, voeten plat. Duw je heupen omhoog tot je lichaam een rechte lijn maakt, houd 2 tellen vast en zak rustig.', makkelijker: 'Minder hoog en zonder vasthouden.' },
    { naam: 'Plank', seconden: 30, uitleg: 'Op je onderarmen en tenen, lichaam in één rechte lijn van hoofd tot hielen. Span je buik aan en blijf rustig ademen.', makkelijker: 'Op je knieën in plaats van je tenen.' },
    { naam: 'Zijplank', seconden: 20, perKant: 'per kant', uitleg: 'Op één onderarm en de zijkant van je voet, heupen omhoog in een rechte lijn. Niet laten zakken.', makkelijker: 'Met je onderste knie op de grond.' },
    { naam: 'Kuitheffen', herhalingen: 15, uitleg: 'Ga op je tenen staan en zak rustig terug. Op de rand van een traptree kun je verder zakken.', makkelijker: 'Op de vlakke vloer, met een hand tegen de muur.' },
  ],
  B: [
    { naam: 'Step-up', herhalingen: 10, perKant: 'per been', uitleg: 'Stap met één voet op een traptree of stevige verhoging en duw je helemaal omhoog. Stap gecontroleerd terug.', makkelijker: 'Een lagere tree.' },
    { naam: 'Eenbenige deadlift', herhalingen: 8, perKant: 'per been', uitleg: 'Sta op één been, knie licht gebogen. Kantel vanuit je heup naar voren terwijl je andere been naar achteren gaat, rug recht. Kom terug omhoog.', makkelijker: 'Houd de tenen van je achterste voet aan de grond.' },
    { naam: 'Clamshell', herhalingen: 15, perKant: 'per kant', uitleg: 'Op je zij, knieën gebogen, voeten tegen elkaar. Open je bovenste knie zonder je heup te laten kantelen en sluit rustig.', makkelijker: 'Minder ver openen.' },
    { naam: 'Dead bug', herhalingen: 10, perKant: 'per kant', uitleg: 'Op je rug, armen omhoog, knieën in een hoek van 90 graden. Strek tegelijk één arm en het andere been uit, onderrug blijft op de grond.', makkelijker: 'Alleen het been strekken.' },
    { naam: 'Bird dog', herhalingen: 10, perKant: 'per kant', uitleg: 'Op handen en knieën. Strek één arm naar voren en het andere been naar achteren, houd 2 tellen vast, rug recht.', makkelijker: 'Alleen een arm of alleen een been.' },
    { naam: 'Eenbenig kuitheffen', herhalingen: 12, perKant: 'per been', uitleg: 'Op één been op je tenen staan en rustig zakken. Hand tegen de muur voor je balans.', makkelijker: 'Op twee benen.' },
  ],
};

export const WARMING_UP = '3 minuten: knieën heffen, beenzwaaien naar voren en opzij, en een paar keer rustig door je knieën.';

// Zwaarder per blok van 4 weken: eerst meer herhalingen of seconden, daarna een set erbij
export function niveauVoorWeek(weekNr) {
  const blok = Math.floor(((weekNr ?? 1) - 1) / 4);
  return { blok, sets: blok >= 2 ? 3 : 2, extraHerhalingen: blok >= 1 ? 2 : 0, extraSeconden: blok >= 1 ? 10 : 0 };
}

// Welke routine: de krachttrainingen in het plan wisselen af tussen A en B
export function routineVoor(plan, trainingId) {
  const kracht = (plan?.weken ?? []).flatMap((w) => w.trainingen).filter((t) => t.type === 'kracht')
    .sort((a, b) => a.datum.localeCompare(b.datum));
  const i = kracht.findIndex((t) => t.id === trainingId);
  return i % 2 === 1 ? 'B' : 'A';
}

export function oefeningen(routine, weekNr) {
  const n = niveauVoorWeek(weekNr);
  return ROUTINES[routine].map((o) => ({
    ...o,
    sets: n.sets,
    dosis: o.seconden
      ? `${n.sets}× ${o.seconden + n.extraSeconden} sec${o.perKant ? ` ${o.perKant}` : ''}`
      : `${n.sets}× ${o.herhalingen + n.extraHerhalingen}${o.perKant ? ` ${o.perKant}` : ''}`,
  }));
}
