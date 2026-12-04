// Feedback na een loopje: hoe zwaar voelde het (1–10) en hoe voel je je (1–5).
import { haal, zet } from './store.js';

export const GEVOEL = ['Slecht', 'Matig', 'Neutraal', 'Goed', 'Top'];

export function feedbackVan(loopjeId) {
  return (haal('feedback') ?? []).find((f) => f.loopjeId === loopjeId) ?? null;
}

export function bewaarFeedback(loopjeId, { zwaarte, gevoel }) {
  const lijst = (haal('feedback') ?? []).filter((f) => f.loopjeId !== loopjeId);
  lijst.push({ loopjeId, zwaarte, gevoel, opgeslagen: new Date().toISOString() });
  zet('feedback', lijst);
}

export function verwijderFeedback(loopjeId) {
  zet('feedback', (haal('feedback') ?? []).filter((f) => f.loopjeId !== loopjeId));
}
