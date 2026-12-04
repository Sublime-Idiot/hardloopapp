// Back-up: alle gegevens naar een JSON-bestand op de telefoon, en weer terugzetten.
// Het bestand blijft op het apparaat; er gaat niets naar een server.
import { exporteer, vervangAlles, haal, zet, FORMAAT_VERSIE } from './store.js';
import * as datum from './datum.js';

export const HERINNER_NA_DAGEN = 30;

export function maakBackup() {
  const inhoud = { app: 'hardloopapp', gemaakt: new Date().toISOString(), gegevens: exporteer() };
  const blob = new Blob([JSON.stringify(inhoud, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hardloopapp-backup-${datum.vandaag()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  zet('bijsturen', { ...(haal('bijsturen') ?? {}), laatsteBackup: datum.vandaag(), backupHerinnerd: null });
}

// Leest en controleert een back-upbestand. Geeft { gegevens, gemaakt } of { fout }.
export async function leesBackup(bestand) {
  let inhoud;
  try {
    inhoud = JSON.parse(await bestand.text());
  } catch {
    return { fout: 'Dit bestand is geen back-up van de app (geen geldige JSON).' };
  }
  const gegevens = inhoud?.app === 'hardloopapp' ? inhoud.gegevens : null;
  if (!gegevens || typeof gegevens !== 'object' || !Array.isArray(gegevens.loopjes)) {
    return { fout: 'Dit bestand is geen back-up van de app.' };
  }
  if ((gegevens.versie ?? 1) > FORMAAT_VERSIE) {
    return { fout: 'Deze back-up komt uit een nieuwere versie van de app. Werk de app eerst bij.' };
  }
  return { gegevens, gemaakt: inhoud.gemaakt };
}

export function zetBackupTerug(gegevens) {
  vervangAlles(gegevens);
}

// Herinnering op Vandaag: geen back-up of ouder dan 30 dagen, en niet al recent weggetikt
export function backupHerinneringNodig() {
  if (!haal('profiel') || haal('voorbeeld')) return false;
  const b = haal('bijsturen') ?? {};
  const vandaag = datum.vandaag();
  const oud = (d) => !d || datum.dagenTussen(d, vandaag) >= HERINNER_NA_DAGEN;
  return oud(b.laatsteBackup) && oud(b.backupHerinnerd);
}

export function stelBackupHerinneringUit() {
  zet('bijsturen', { ...(haal('bijsturen') ?? {}), backupHerinnerd: datum.vandaag() });
}
