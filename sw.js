// Service worker van de Invloedrijk Communiceren App.
// Eerst het netwerk, zodat nieuwe versies en opgaven direct binnenkomen;
// zonder verbinding valt de app terug op de laatst bewaarde bestanden.
const CACHE = "icapp-v1.8.1";
const BASIS = [
  "./", "index.html", "style.css", "app.js", "store.js", "config.js", "icon.svg",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "content/index.json", "content/patronen.json", "content/structuren.json", "content/naslag.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASIS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const eigen = url.origin === self.location.origin;
  const supabaseLib = url.hostname === "cdn.jsdelivr.net";
  if (!eigen && !supabaseLib) return; // gegevens van Supabase nooit bewaren

  e.respondWith(
    // eigen bestanden altijd bij de server controleren, niet uit de browsercache halen
    fetch(eigen ? new Request(req, { cache: "no-cache" }) : req)
      .then((res) => {
        if (res.ok) {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(req, kopie));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
