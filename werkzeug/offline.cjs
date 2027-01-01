// Skript G – Auswahlseite + Offline-Speicher für die 3D-Modelle bauen.
// Aufruf im Repository-Ordner:  node werkzeug/offline.cjs <ordner>
// Vorher liegen die Modellseiten im Ordner (wohnung.html aus Skript F, apotheker.html / spiegel.html
// aus den Artifacts). Das Skript ist wiederholbar: bereits umgebaute Seiten bleiben gleich.
// Es baut: Modellseiten ohne Internet-Abhängigkeiten, index.html (Auswahl), app.js, sw.js,
// version.json (Stand je Modell), manifest.webmanifest.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const O = process.argv[2]; if (!O || !fs.existsSync(O)) throw new Error('Ordner fehlt');
const P = f => path.join(O, f);
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const stamp = d => d.toISOString().replace(/[-:T]/g, '').slice(0, 14);   // UTC, wie Skript F

const MODELLE = [
  { id: 'wohnung', datei: 'wohnung.html', titel: 'Wohnung', text: 'Grundriss in 3D mit Möbeln, Licht und Elektro', bild: 'haus' },
  { id: 'apotheker', datei: 'apotheker.html', titel: 'Apothekerschrank', text: 'Weiß, 7 Innenladen und 3 Fachböden', bild: 'apo' },
  { id: 'spiegel', datei: 'spiegel.html', titel: 'Spiegelschrank Garderobe', text: 'Wildeiche, Spiegel- und Rahmenvarianten', bild: 'spiegel' },
];
const THREE_VER = '0.170.0';
const CDN = `https://cdn.jsdelivr.net/npm/three@${THREE_VER}/`;

const alt = fs.existsSync(P('version.json')) ? JSON.parse(fs.readFileSync(P('version.json'), 'utf8')) : {};
const jetzt = stamp(new Date());

const CSS = `<style id="m3d-css">
.m3d-back { display: inline-flex; align-items: center; gap: 4px; min-height: 40px; padding: 0 12px 0 8px; border: 1px solid var(--line, #C5CBD1); border-radius: 8px; color: inherit; text-decoration: none; font: 500 13px 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; background: transparent; }
.m3d-back:hover { border-color: #8A949E; }
.m3d-back svg { width: 16px; height: 16px; }
.head .m3d-back { margin-bottom: 10px; }
.m3d-off { display: inline-flex; align-items: center; gap: 5px; margin-left: 8px; color: #2E7D4F; font: 500 13px 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; vertical-align: middle; }
.m3d-off svg { width: 18px; height: 18px; }
header .m3d-off { margin-left: 0; }
@media (max-width: 760px) { .head .m3d-back, .head .m3d-off { display: none; } }
/* Schränke: Kopfzeile mit Abstand unter der iPad-Statusleiste, wie das Seitenfeld der Wohnung */
body > header:not(#topbar) { padding-top: calc(14px + env(safe-area-inset-top, 0px)); padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
</style>`;
const BACK = '<a class="m3d-back" href="./"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Alle Modelle</a>';

function umbauen(m) {
  let h = fs.readFileSync(P(m.datei), 'utf8');
  const mtime = fs.statSync(P(m.datei)).mtime;   // vor dem Schreiben merken
  let appVersion = null;
  const rep = (a, b, pflicht = true) => { if (!h.includes(a)) { if (pflicht) throw new Error(m.datei + ': fehlt ' + a.slice(0, 70)); return; } h = h.split(a).join(b); };
  // 1) Three.js aus dem eigenen Ordner statt aus dem Internet
  const ver = /cdn\.jsdelivr\.net\/npm\/three@([\d.]+)\//.exec(h);
  if (ver && ver[1] !== THREE_VER) throw new Error(m.datei + ': three ' + ver[1] + ' statt ' + THREE_VER + ' – bibliotheken.cjs anpassen');
  rep(CDN + 'build/three.module.js', './lib/three.module.js', false);
  rep(CDN + 'examples/jsm/', './lib/addons/', false);
  // 2) Schriften aus dem eigenen Ordner
  h = h.replace(/\s*<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"( crossorigin)?>/g, '');
  h = h.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/, '<link rel="stylesheet" href="fonts/fonts.css">');
  // 3) alte Aktualisierung aus Skript F entfernen (macht jetzt app.js)
  h = h.replace(/<script>window\.APP_VERSION='(\d+)';[\s\S]*?<\/script>/, (x, v) => { appVersion = v; return ''; });
  h = h.replace(/\n?<meta http-equiv="Cache-Control" content="no-cache">/, '');
  // 4) Kopf: Web-App-Angaben, Kennung, Stil, app.js (nur einmal)
  if (!h.includes('<meta name="m3d"')) {
    const kopf = [`<meta name="m3d" content="${m.id}">`];
    if (!h.includes('name="robots"')) kopf.push('<meta name="robots" content="noindex, nofollow">');
    if (!h.includes('rel="manifest"')) kopf.push('<link rel="manifest" href="manifest.webmanifest">');
    if (!h.includes('apple-mobile-web-app-capable')) kopf.push('<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-status-bar-style" content="default">');
    if (!h.includes('apple-mobile-web-app-title')) kopf.push('<meta name="apple-mobile-web-app-title" content="3D-Modelle">');
    if (!h.includes('apple-touch-icon')) kopf.push('<link rel="apple-touch-icon" href="icon-180.png">');
    kopf.push(CSS, '<script src="app.js" defer></script>');
    rep('<meta charset="utf-8">', '<meta charset="utf-8">\n' + kopf.join('\n'));
  }
  h = h.replace(/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="3D-Modelle">');
  h = h.replace(/<style id="m3d-css">[\s\S]*?<\/style>/, () => CSS);   // Stil immer auf dem neuesten Stand
  // 5) Zurück zur Auswahl
  if (!h.includes('class="m3d-back"')) {
    if (m.id === 'wohnung') {
      rep('<header id="topbar">', '<header id="topbar">' + BACK);
      rep('<div class="head"><h1>', '<div class="head">' + BACK + '<h1>');
    } else {
      rep('<header>', '<header>\n  ' + BACK);
    }
  }
  // 6) Namen aus Kommentaren (öffentliche Seite); „IKEA ALEX“ bleibt
  h = h.replace(/Quelle: Alex, Gespräch [\d-]+/g, 'Quelle: Vorgabe').replace(/\(Alex,? [\d.]+\):?/g, '').replace(/\bAlex( [\d.]+)?,?:? ?/g, '');
  fs.writeFileSync(P(m.datei), h);
  // Stand: gleich bleibender Inhalt behält seinen Stand (eigene Zusätze wie Stil und Zurück-Knopf zählen nicht)
  const hash = sha(h.replace(/<style id="m3d-css">[\s\S]*?<\/style>/, '').split(BACK).join(''));
  const vorher = alt.modelle && alt.modelle[m.id];
  let stand;
  if (vorher && vorher.hash === hash) stand = vorher.stand;
  else if (!alt.modelle) stand = appVersion || stamp(mtime);   // erster Lauf
  else stand = jetzt;
  // Bibliotheken, die diese Seite braucht (mit Abhängigkeiten)
  const libs = new Set(['lib/three.module.js']);
  const q = [...h.matchAll(/from\s+['"]three\/addons\/([^'"]+)['"]/g)].map(x => x[1]);
  while (q.length) {
    const rel = q.shift(); const f = 'lib/addons/' + rel; if (libs.has(f)) continue;
    if (!fs.existsSync(P(f))) throw new Error(m.datei + ': ' + f + ' fehlt – node werkzeug/bibliotheken.cjs ' + O);
    libs.add(f);
    for (const x of fs.readFileSync(P(f), 'utf8').matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) q.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), x[1])));
  }
  const bad = ['Alex', 'Schönmann', 'Schoenmann', 'Haunsperg', 'Salzburg', '5020', 'Top 08', 'claude.ai', 'Meine Ablage', 'googleapis', 'jsdelivr', 'amzn', 'amazon'];
  const funde = bad.filter(b => h.includes(b));
  if (funde.length) throw new Error(m.datei + ': noch enthalten: ' + funde.join(', '));
  return { ...m, hash, stand, braucht: [m.datei, ...libs, 'fonts/fonts.css', 'app.js'] };
}

const mods = MODELLE.map(umbauen);
const schriften = fs.readdirSync(P('fonts')).filter(f => f.endsWith('.woff2')).map(f => 'fonts/' + f);
for (const m of mods) m.braucht.push(...schriften);

// ---------------------------------------------------------------- app.js (in jeder Seite)
const APP = `// Offline-Speicher anmelden und aktuell halten. Neue Fassung → Seite neu laden (nie während VR).
(function () {
  if (!('serviceWorker' in navigator)) return;
  var sw = navigator.serviceWorker, hatte = !!sw.controller, laedt = false;
  function vr() { var w = window.WOHNUNG; return !!(w && w.vr && w.vr.state && w.vr.state.on); }
  sw.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
    window.M3D_REG = reg;
    var zuletzt = 0;
    function pruefen() { if (document.visibilityState !== 'visible') return; var n = Date.now(); if (n - zuletzt < 20000) return; zuletzt = n; reg.update().catch(function () {}); }
    document.addEventListener('visibilitychange', pruefen); window.addEventListener('focus', pruefen); window.addEventListener('online', function () { zuletzt = 0; pruefen(); });
    document.dispatchEvent(new Event('m3d-reg'));
  }).catch(function () {});
  sw.addEventListener('controllerchange', function () {
    if (!hatte) { hatte = true; document.dispatchEvent(new Event('m3d-bereit')); return; }
    if (laedt) return;
    function neu() { laedt = true; location.reload(); }
    if (!vr() && document.visibilityState === 'visible') return neu();
    document.addEventListener('visibilitychange', function f() { if (document.visibilityState === 'visible' && !vr()) { document.removeEventListener('visibilitychange', f); neu(); } });
  });
  // Häkchen „Offline“ neben dem Zurück-Knopf, sobald alle Dateien dieses Modells gespeichert sind
  var BRAUCHT = ${JSON.stringify(Object.fromEntries(mods.map(m => [m.datei, m.braucht])))};
  var datei = location.pathname.split('/').pop(), liste = BRAUCHT[datei];
  if (!liste || !window.caches) return;
  var ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="m4.8 8.2 2.2 2.2 4.2-4.6" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  async function alle() { for (var i = 0; i < liste.length; i++) { if (!(await caches.match(new URL(liste[i], location.href).href, { ignoreSearch: true }))) return false; } return true; }
  var versuche = 0;
  async function zeigen() {
    if (await alle()) {
      document.querySelectorAll('.m3d-back').forEach(function (a) { if (a.nextElementSibling && a.nextElementSibling.classList.contains('m3d-off')) return; var s = document.createElement('span'); s.className = 'm3d-off'; s.title = 'Offline verfügbar'; s.innerHTML = ICON + 'Offline'; a.after(s); });
    } else if (++versuche < 60) setTimeout(zeigen, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', zeigen); else zeigen();
})();
`;
fs.writeFileSync(P('app.js'), APP);

// ---------------------------------------------------------------- version.json + manifest
fs.writeFileSync(P('manifest.webmanifest'), JSON.stringify({ name: '3D-Modelle', short_name: '3D-Modelle', start_url: './', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#F4F3F0', theme_color: '#96652F', icons: [192, 512].map(n => ({ src: 'icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png' })) }, null, 2));

// ---------------------------------------------------------------- index.html (Auswahl)
const BILD = {
  haus: '<path d="M6 22 24 8l18 14" /><path d="M11 19v20h26V19" /><path d="M20 39V28h8v11" />',
  apo: '<rect x="15" y="6" width="18" height="36" rx="1.5" /><path d="M15 15h18M15 22h18M15 29h18" /><path d="M22 10.5h4M22 18.5h4M22 25.5h4M22 33h4" />',
  spiegel: '<rect x="9" y="8" width="30" height="32" rx="1.5" /><path d="M24 8v32" /><path d="M14 14l5-4M14 21l8-7M29 14l5-4M29 21l8-7" />',
};
const daten = mods.map(m => ({ id: m.id, datei: m.datei, titel: m.titel, stand: m.stand, braucht: m.braucht }));
const INDEX = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="m3d" content="auswahl">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>3D-Modelle</title>
<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="3D-Modelle">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="fonts/fonts.css">
<script src="app.js" defer></script>
<style>
:root { --bg: #F4F3F0; --card: #FFFFFF; --ink: #1E2A36; --mut: #5B6773; --line: #D9DDE1; --acc: #96652F; --ok: #2F7A52; --warn: #9A5B00; }
@media (prefers-color-scheme: dark) { :root { --bg: #111315; --card: #181B1E; --ink: #E5E8E6; --mut: #98A1A8; --line: #2B3135; --acc: #D49A58; --ok: #69B28A; --warn: #E2A15A; } }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--ink); font: 15px/1.45 'IBM Plex Sans', system-ui, sans-serif; -webkit-text-size-adjust: 100%; }
main { max-width: 720px; margin: 0 auto; padding: max(40px, calc(env(safe-area-inset-top) + 28px)) max(20px, env(safe-area-inset-right)) max(32px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left)); }
h1 { font-size: 26px; font-weight: 600; letter-spacing: -.01em; margin: 0 0 6px; }
.lead { margin: 0 0 28px; color: var(--mut); }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
a.karte { display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 18px; padding: 18px 20px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; color: inherit; text-decoration: none; min-height: 96px; }
a.karte:hover { border-color: #8A949E; }
a.karte:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
.bild { width: 64px; height: 64px; border-radius: 10px; background: color-mix(in srgb, var(--acc) 12%, transparent); display: grid; place-items: center; }
.bild svg { width: 44px; height: 44px; fill: none; stroke: var(--acc); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.titel { font-size: 18px; font-weight: 600; margin: 0; }
.text { margin: 2px 0 8px; color: var(--mut); font-size: 14px; }
.status { display: flex; align-items: center; gap: 6px; font-size: 13.5px; color: var(--mut); }
.status.ok { color: var(--ok); }
.status.warn { color: var(--warn); }
.status svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pfeil { width: 20px; height: 20px; fill: none; stroke: var(--mut); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.fuss { margin-top: 28px; color: var(--mut); font-size: 13px; }
</style>
</head>
<body>
<main>
  <h1>3D-Modelle</h1>
  <p class="lead" id="lead">&nbsp;</p>
  <ul>
${mods.map(m => `    <li><a class="karte" href="${m.datei}" data-id="${m.id}">
      <span class="bild"><svg viewBox="0 0 48 48" aria-hidden="true">${BILD[m.bild]}</svg></span>
      <span><p class="titel">${m.titel}</p><p class="text">${m.text}</p><span class="status" data-status>&nbsp;</span></span>
      <svg class="pfeil" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg>
    </a></li>`).join('\n')}
  </ul>
  <p class="fuss" id="fuss"></p>
</main>
<script>
(function () {
  var M = ${JSON.stringify(daten)};
  var ICON = { ok: '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>', laden: '<svg viewBox="0 0 16 16"><path d="M8 2.5v3M8 10.5v3M2.5 8h3M10.5 8h3"/></svg>', nein: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/></svg>' };
  function datum(s) { var d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12))); return d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' + d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); }
  var neuer = {};
  function setze(m, art, text) { var el = document.querySelector('[data-id="' + m.id + '"] [data-status]'); el.className = 'status' + (art === 'ok' ? ' ok' : art === 'nein' ? ' warn' : ''); el.innerHTML = ICON[art] + '<span>' + text + '</span>'; }
  async function gespeichert(m) { for (var i = 0; i < m.braucht.length; i++) { if (!(await caches.match(new URL(m.braucht[i], location.href).href, { ignoreSearch: true }))) return false; } return true; }
  var fertig = false;
  async function pruefen() {
    var online = navigator.onLine, lead = document.getElementById('lead');
    if (!('serviceWorker' in navigator) || !window.caches) { lead.textContent = 'Offline nicht möglich in diesem Browser.'; M.forEach(function (m) { setze(m, 'nein', 'Stand ' + datum(m.stand)); }); return true; }
    var alle = true;
    for (var i = 0; i < M.length; i++) {
      var m = M[i], ok = await gespeichert(m);
      if (ok && neuer[m.id]) setze(m, 'laden', 'Stand ' + datum(m.stand) + ' · Neue Fassung wird geladen');
      else if (ok) setze(m, 'ok', 'Offline verfügbar · Stand ' + datum(m.stand));
      else { alle = false; setze(m, online ? 'laden' : 'nein', online ? 'Wird gespeichert' : 'Nicht offline verfügbar'); }
    }
    lead.textContent = alle ? '' : online ? 'Die Modelle werden für offline gespeichert.' : 'Nicht alle Modelle offline verfügbar. Einmal mit Internet öffnen.';
    return alle && !Object.keys(neuer).length;
  }
  async function vergleichen() {   // gibt es online schon eine neuere Fassung?
    if (!navigator.onLine) return;
    try { var r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); var j = await r.json(); neuer = {};
      M.forEach(function (m) { if (j.modelle && j.modelle[m.id] && j.modelle[m.id].stand !== m.stand) neuer[m.id] = true; });
      if (Object.keys(neuer).length && window.M3D_REG) window.M3D_REG.update().catch(function () {});
    } catch (e) {}
  }
  var runden = 0;
  async function schleife() { var ok = await pruefen(); if (!ok && ++runden < 90) setTimeout(schleife, 1500); }
  document.addEventListener('m3d-bereit', pruefen);
  document.addEventListener('m3d-reg', function () { vergleichen().then(pruefen); });
  window.addEventListener('online', function () { runden = 0; vergleichen().then(schleife); });
  window.addEventListener('offline', pruefen);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { runden = 0; vergleichen().then(schleife); } });
  vergleichen().then(schleife);
})();
</script>
</body>
</html>
`;
fs.writeFileSync(P('index.html'), INDEX);

// ---------------------------------------------------------------- sw.js (Offline-Speicher)
const alleDateien = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', ...new Set(mods.flatMap(m => m.braucht))];
for (const f of alleDateien) if (f !== './' && !fs.existsSync(P(f))) throw new Error('fehlt: ' + f);
const inhalt = alleDateien.filter(f => f !== './').map(f => f + ':' + sha(fs.readFileSync(P(f)))).join('|');
const CACHE = 'm3d-' + sha(inhalt);
const SW = `// Offline-Speicher für die 3D-Modelle. Neue Fassung = neuer Name → alles wird neu gespeichert.
const CACHE = '${CACHE}';
const DATEIEN = ${JSON.stringify(alleDateien)};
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
`;
fs.writeFileSync(P('sw.js'), SW);
// v = Speichername: ältere, noch offene Fassungen (vor 01.01.2027) sehen die Änderung und laden die Auswahl neu
const version = { v: CACHE, modelle: Object.fromEntries(mods.map(m => [m.id, { stand: m.stand, hash: m.hash }])) };
fs.writeFileSync(P('version.json'), JSON.stringify(version));

let kb = 0; for (const f of alleDateien) if (f !== './') kb += fs.statSync(P(f)).size / 1024;
console.log('Speicher', CACHE, '·', alleDateien.length, 'Dateien ·', (kb / 1024).toFixed(1), 'MB');
for (const m of mods) console.log(m.id.padEnd(10), 'Stand', m.stand, m.hash, (alt.modelle && alt.modelle[m.id] && alt.modelle[m.id].hash === m.hash) ? '(unverändert)' : '(neu)');
