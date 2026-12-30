const CACHE_NAME = 'gongkao-shell-v17';
const APP_SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/auth-config.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-64.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_SHELL);
        try {
          const response = await fetch('/api/today', { cache: 'no-store' });
          if (response.ok) await cache.put('/api/today', response);
        } catch {
          // 首次安装时如果内容接口暂时不可用，不阻塞应用壳安装。
        }
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (url.pathname === '/api/today') {
            const days = await caches.open(CACHE_NAME).then((cache) => cache.keys());
            const latest = days
              .filter((key) => key.url.includes('/api/days/'))
              .sort((a, b) => b.url.localeCompare(a.url))[0];
            if (latest) {
              const response = await caches.match(latest);
              if (response) return response;
            }
          }
          return new Response(JSON.stringify({ ok: false, offline: true, error: '当前离线，且没有可用的缓存内容。' }), {
            status: 503,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          });
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || new Response('离线状态下无法加载该资源。', { status: 503 }));
      return cached || network;
    }),
  );
});
