// Cloudflare Worker: doorgeefluik tussen de hardloopapp en Garmins persoonlijke API.
// Garmin staat geen aanroepen vanuit een webpagina toe (CORS), deze Worker wel.
// - Bewaart niets: de sleutel en het token komen per verzoek mee van haar telefoon.
// - Alleen verzoeken vanaf de app (en localhost om te testen).
// - Alleen de paden die de app nodig heeft: token, loopjes zoeken, één loopje, km-splits, FIT-bestand.

const GARMIN = 'https://personal.connectapi.garmin.com';

const TOEGESTANE_HERKOMST = [
  /^https:\/\/sublime-idiot\.github\.io$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

const PADEN = [
  { methode: 'POST', pad: /^\/personalapitoken-service\/personal-api\/personal-api-key\/token$/ },
  { methode: 'GET', pad: /^\/activitylist-service\/activities\/search\/activities$/ },
  { methode: 'GET', pad: /^\/activity-service\/activity\/\d+(\/splits)?$/ },
  { methode: 'GET', pad: /^\/download-service\/files\/activity\/\d+$/ },
];

function corsKoppen(herkomst) {
  return {
    'Access-Control-Allow-Origin': herkomst,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export default {
  async fetch(verzoek) {
    const herkomst = verzoek.headers.get('Origin') ?? '';
    if (!TOEGESTANE_HERKOMST.some((r) => r.test(herkomst))) {
      return new Response('Niet toegestaan', { status: 403 });
    }
    const cors = corsKoppen(herkomst);
    if (verzoek.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(verzoek.url);
    if (!PADEN.some((p) => p.methode === verzoek.method && p.pad.test(url.pathname))) {
      return new Response('Onbekend pad', { status: 404, headers: cors });
    }
    const autorisatie = verzoek.headers.get('Authorization');
    if (!autorisatie) return new Response('Sleutel of token ontbreekt', { status: 401, headers: cors });

    const antwoord = await fetch(GARMIN + url.pathname + url.search, {
      method: verzoek.method,
      headers: { Authorization: autorisatie, Accept: verzoek.headers.get('Accept') ?? '*/*' },
    });
    const koppen = new Headers(cors);
    const soort = antwoord.headers.get('Content-Type');
    if (soort) koppen.set('Content-Type', soort);
    return new Response(antwoord.body, { status: antwoord.status, headers: koppen });
  },
};
