// Offline-Speicher für die 3D-Modelle. Neue Fassung = neuer Name → alles wird neu gespeichert.
const CACHE = 'm3d-c1c033c5253a1820';
const DATEIEN = ["./","index.html","app.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","wohnung.html","lib/three.module.js","lib/addons/controls/OrbitControls.js","lib/addons/environments/RoomEnvironment.js","lib/addons/lights/RectAreaLightUniformsLib.js","lib/addons/geometries/RoundedBoxGeometry.js","lib/addons/effects/StereoEffect.js","lib/addons/lights/RectAreaLightTexturesLib.js","fonts/fonts.css","app.js","fonts/IBMPlexMono-400.woff2","fonts/IBMPlexMono-500.woff2","fonts/IBMPlexSans-400.woff2","apotheker.html","lib/addons/renderers/CSS2DRenderer.js","spiegel.html"];
const BASIS = new URL('./', self.location).pathname;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(DATEIEN.map(f =>
    fetch(new Request(f, { cache: 'reload' })).then(r => { if (!r.ok || r.redirected) throw new Error(f + ' ' + r.status); return c.put(f, r); })
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('m3d-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== self.location.origin || !u.pathname.startsWith(BASIS)) return;
  if (u.pathname.endsWith('/version.json') || u.pathname.endsWith('/sw.js')) return;   // immer aus dem Netz
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true })).then(m => m || fetch(r)));
});
