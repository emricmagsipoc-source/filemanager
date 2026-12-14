const CACHE_PREFIX = 'docucore-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const APP_SCOPE = self.registration.scope;
const INDEX_URL = new URL('index.html', APP_SCOPE).href;
const APP_SHELL = [
  APP_SCOPE,
  INDEX_URL,
  new URL('manifest.json', APP_SCOPE).href,
  new URL('pwa-icon-192.png', APP_SCOPE).href,
  new URL('pwa-icon-512.png', APP_SCOPE).href,
];

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(APP_SHELL);

  const indexResponse = await cache.match(INDEX_URL);
  const html = await indexResponse.text();
  const staticPrefix = new URL('static/', APP_SCOPE).pathname;
  const staticAssets = Array.from(
    html.matchAll(/(?:src|href)=["']([^"']+)["']/g),
    ([, source]) => new URL(source, APP_SCOPE),
  )
    .filter(
      (assetUrl) =>
        assetUrl.origin === self.location.origin && assetUrl.pathname.startsWith(staticPrefix),
    )
    .map((assetUrl) => assetUrl.href);

  await cache.addAll(staticAssets);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(INDEX_URL, response.clone());
          }
          return response;
        } catch {
          return (await caches.match(request)) || caches.match(INDEX_URL);
        }
      })(),
    );
    return;
  }

  const isStaticAsset =
    ['font', 'image', 'manifest', 'script', 'style'].includes(request.destination) ||
    requestUrl.pathname.includes('/static/');
  if (!isStaticAsset) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })(),
  );
});
