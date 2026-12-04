// Weergave van tempo's, tijden en afstanden in Nederlandse notatie.

// 335 -> "5:35"
export function tempo(secPerKm) {
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 2910 -> "48:30", 7290 -> "2:01:30"
export function tijd(sec) {
  const s = Math.round(sec);
  const u = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return u > 0 ? `${u}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

// 8 -> "8 km", 8.5 -> "8,5 km"; vast=1 -> "8,0"
export function km(waarde, vast) {
  const tekst = vast != null
    ? waarde.toFixed(vast)
    : String(Math.round(waarde * 10) / 10);
  return tekst.replace('.', ',');
}

// Invoer lezen. Geeft null bij ongeldige invoer.
// "1:50:59" -> 6659, "24:08" -> 1448, "45" -> 2700 (alleen minuten)
export function leesTijd(tekst) {
  const delen = String(tekst ?? '').trim().replace(/\./g, ':').split(':');
  if (!delen[0] || delen.length > 3 || delen.some((d) => !/^\d+$/.test(d))) return null;
  const getallen = delen.map(Number);
  if (getallen.length > 1 && getallen.slice(1).some((n) => n >= 60)) return null;
  if (getallen.length === 1) return getallen[0] * 60;
  if (getallen.length === 2) return getallen[0] * 60 + getallen[1];
  return getallen[0] * 3600 + getallen[1] * 60 + getallen[2];
}

// "5:35" -> 335 (sec per km)
export function leesTempo(tekst) {
  const delen = String(tekst ?? '').trim().replace(/\./g, ':').split(':');
  if (delen.length !== 2 || delen.some((d) => !/^\d+$/.test(d))) return null;
  const [m, s] = delen.map(Number);
  return s < 60 && m > 0 ? m * 60 + s : null;
}

// "8,5" of "8.5" -> 8.5
export function leesKm(tekst) {
  const n = Number(String(tekst ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function tempoBereik(min, max) {
  return max && max !== min ? `${tempo(min)}–${tempo(max)}` : `${tempo(min)} /km`;
}
