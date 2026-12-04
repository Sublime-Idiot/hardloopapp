// Datumhulpjes. Datums worden opgeslagen als 'JJJJ-MM-DD' in lokale tijd.

const DAGEN_KORT = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const MAANDEN_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
export const WEEKLETTERS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'];

export function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function vanIso(s) {
  const [j, m, d] = s.split('-').map(Number);
  return new Date(j, m - 1, d);
}

export function vandaag() {
  return iso(new Date());
}

export function plusDagen(s, n) {
  const d = vanIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

// Maandag van de week waarin de datum valt
export function maandagVan(s) {
  const d = vanIso(s);
  const dag = (d.getDay() + 6) % 7; // ma=0 ... zo=6
  d.setDate(d.getDate() - dag);
  return iso(d);
}

export function weekdagIndex(s) {
  return (vanIso(s).getDay() + 6) % 7;
}

export function dagenTussen(a, b) {
  return Math.round((vanIso(b) - vanIso(a)) / 86400000);
}

// "Di 1 december"
export function lang(s) {
  const d = vanIso(s);
  return `${DAGEN_KORT[d.getDay()]} ${d.getDate()} ${MAANDEN[d.getMonth()]}`;
}

// "15 mrt"
export function kort(s) {
  const d = vanIso(s);
  return `${d.getDate()} ${MAANDEN_KORT[d.getMonth()]}`;
}

// "do 3 dec"
export function dagKort(s) {
  const d = vanIso(s);
  return `${DAGEN_KORT[d.getDay()].toLowerCase()} ${d.getDate()} ${MAANDEN_KORT[d.getMonth()]}`;
}
