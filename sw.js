/* Service worker de PresionApp.
   Todas las rutas son relativas para funcionar en GitHub Pages
   (por ejemplo https://cesarcard1981.github.io/PresionAPP/). */

const CACHE = 'presionapp-v4';
const ASSETS = [
    './',
    './index.html',
    './privacy.html',
    './style.css',
    './app.js',
    './lib/config.js',
    './lib/model.js',
    './lib/storage.js',
    './lib/sync.js',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-32.png',
    './icons/logo.svg',
    './icons/logo-maskable.svg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request);
        const url = new URL(request.url);
        if (response.ok && !url.searchParams.has('code')) {
            cache.put(request, response.clone());
            if (request.mode === 'navigate') {
                const path = url.pathname;
                if (path.endsWith('/privacy.html')) {
                    cache.put('./privacy.html', response.clone());
                } else if (path.endsWith('/') || path.endsWith('/index.html')) {
                    cache.put('./index.html', response.clone());
                    cache.put('./', response.clone());
                }
            }
        }
        return response;
    } catch {
        const cached = await cache.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
            const path = new URL(request.url).pathname;
            if (path.endsWith('/privacy.html')) {
                const privacy = await cache.match('./privacy.html');
                if (privacy) return privacy;
            }
            const fallback = await cache.match('./index.html') || await cache.match('./');
            if (fallback) return fallback;
        }
        return new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
}
