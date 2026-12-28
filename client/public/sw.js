const CACHE_NAME = "devcore-portal-shell-v4";
const SHELL = ["/app", "/manifest.webmanifest", "/app-icon-192.png", "/logo.webp", "/logo-mark.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("devcore-portal-shell-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

const store = async (key, response) => {
  if (response.ok) {
    const copy = response.clone();
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, copy);
  }
  return response;
};

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Razgovori i podaci o računu nikad se ne spremaju na uređaj.
  if (url.pathname.startsWith("/api")) return;

  if (event.request.mode === "navigate") {
    // Stranica uvijek prvo s mreže; ista kopija služi i bez veze. Adresa s parametrima (npr. reset link) se ne sprema.
    event.respondWith(fetch(event.request)
      .then((response) => (url.pathname === "/app" ? store("/app", response) : response))
      .catch(() => caches.match("/app")));
    return;
  }

  // Datoteke iz /assets imaju otisak sadržaja u imenu, a fontovi se ne mijenjaju.
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request).then((response) => store(event.request, response))));
  }
});
