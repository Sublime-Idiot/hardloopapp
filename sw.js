// Service worker: bewaart de app-bestanden zodat de app offline werkt.
// VERHOOG VERSIE bij elke wijziging die online gaat, anders toont de telefoon de oude versie.
const VERSIE = 3;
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

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(BESTANDEN)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Online (GitHub Pages): eerst uit de cache, anders van het netwerk.
// Lokaal testen: eerst het netwerk, zodat wijzigingen direct zichtbaar zijn.
const LOKAAL = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const uitCache = () => caches.match(event.request, { ignoreSearch: true });
  event.respondWith(
    LOKAAL
      ? fetch(event.request).catch(uitCache)
      : uitCache().then((hit) => hit || fetch(event.request))
  );
});
