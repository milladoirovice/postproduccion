// sw.js (Service Worker Básico)
const CACHE_NAME = 'postpro-planner-v1';
const urlsToCache = [
    '/',
    'index.html',
    'style.css',
    'app.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                if (response) {
                    return response; // Devuelve desde la caché si existe
                }
                return fetch(event.request); // Si no, busca en la red
            })
    );
});