// Service Worker para Gasolineras Extremadura (PWA, revalidación automática y respaldo offline)
const CACHE_NAME = "combustible-ex-v1.4.3";
const STATIC_ASSETS = [
  "/site.webmanifest",
  "/assets/logo.svg",
  "/assets/favicon.svg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/apple-touch-icon.png",
  "/favicon.ico"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Endpoint ligero de versión: siempre solo red para detectar publicaciones nuevas al instante
  if (url.pathname === "/datos/version.json") {
    event.respondWith(
      fetch(event.request.url, { cache: "no-cache", credentials: "same-origin" })
    );
    return;
  }

  const isHtmlNavigation =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  // Navegación HTML y datos JSON (/datos/): siempre network-first con revalidación ETag (no-cache)
  if (isHtmlNavigation || url.pathname.startsWith("/datos/")) {
    const cacheKey = isHtmlNavigation ? url.pathname : event.request;
    event.respondWith(
      fetch(event.request.url, { cache: "no-cache", credentials: "same-origin" })
        .then((response) => {
          if (isHtmlNavigation && response && response.redirected) {
            return Response.redirect(response.url, 302);
          }
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(cacheKey).then((cached) => {
            if (cached) return cached;
            if (isHtmlNavigation) return caches.match("/");
            return Response.error();
          })
        )
    );
    return;
  }

  // Resto de activos estáticos del mismo origen (/_astro/*, /assets/*, iconos): stale-while-revalidate
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === "basic"
          ) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
