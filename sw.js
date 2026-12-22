// Service worker: bewaart de app-bestanden zodat de app offline werkt.
// VERHOOG VERSIE bij elke wijziging die online gaat, anders toont de telefoon de oude versie.
const VERSIE = 6;
const CACHE = `hardloopapp-v${VERSIE}`;

const BESTANDEN = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/store.js',
  './js/loopjes.js',
  './js/voorbeeld.js',
  './js/opmaak.js',
  './js/datum.js',
  './js/melding.js',
  './js/vdot.js',
  './js/niveau.js',
  './js/doelen.js',
  './js/schermen/vandaag.js',
  './js/schermen/instellingen.js',
  './js/schermen/onboarding.js',
  './js/schermen/rekenhulpen.js',
  './js/schermen/tempolijst.js',
  './js/plan.js',
  './js/planbeheer.js',
  './js/schermen/plan.js',
  './js/schermen/training.js',
  './js/schermen/trainingweergave.js',
  './js/schermen/beschikbaarheid.js',
  './js/score.js',
  './js/feedback.js',
  './js/schermen/loopjes.js',
  './js/schermen/loopje.js',
  './js/schermen/loopjenieuw.js',
  './js/activiteiten.js',
  './js/schermen/activiteit.js',
  './js/fit.js',
  './js/garmin.js',
  './js/bijsturen.js',
  './js/uitslagen.js',
  './js/schermen/bijsturen.js',
  './js/kracht.js',
  './js/backup.js',
  './js/schermen/grafiek.js',
  './js/schermen/voortgang.js',
  './js/schermen/week.js',
  './js/schermen/weekaanpassen.js',
  './fonts/barlow-400.woff2',
  './fonts/barlow-500.woff2',
  './fonts/barlow-600.woff2',
  './fonts/barlow-condensed-600.woff2',
  './fonts/barlow-condensed-800.woff2',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

// Bij installeren alles vers ophalen ('reload'): niet uit de tijdelijke opslag van de browser,
// anders kan een oude versie van een bestand in de nieuwe cache belanden.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(BESTANDEN.map((url) => new Request(url, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Online (GitHub Pages): eerst uit de cache (snel en offline bruikbaar), en op de achtergrond
// de nieuwste versie ophalen en bewaren. Een verouderd bestand herstelt zich zo bij de volgende keer openen.
// Lokaal testen: eerst het netwerk, zodat wijzigingen direct zichtbaar zijn.
const LOKAAL = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Verzoeken naar andere adressen (zoals Garmin via de Worker) gaan buiten de cache om
  if (new URL(event.request.url).origin !== self.location.origin) return;
  const uitCache = () => caches.match(event.request, { ignoreSearch: true });
  if (LOKAAL) {
    event.respondWith(fetch(event.request).catch(uitCache));
    return;
  }
  const vanNetwerk = fetch(event.request, { cache: 'no-cache' }).then(async (antwoord) => {
    if (antwoord.ok && new URL(event.request.url).origin === self.location.origin) {
      const c = await caches.open(CACHE);
      await c.put(event.request, antwoord.clone());
    }
    return antwoord;
  });
  event.waitUntil(vanNetwerk.catch(() => {})); // offline: geen probleem, de cache blijft
  event.respondWith(uitCache().then((hit) => hit || vanNetwerk));
});
