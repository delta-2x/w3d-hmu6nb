// Offline-Speicher anmelden und aktuell halten. Neue Fassung → Seite neu laden (nie während VR).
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
  var BRAUCHT = {"wohnung.html":["wohnung.html","lib/three.module.js","lib/addons/controls/OrbitControls.js","lib/addons/environments/RoomEnvironment.js","lib/addons/lights/RectAreaLightUniformsLib.js","lib/addons/geometries/RoundedBoxGeometry.js","lib/addons/effects/StereoEffect.js","lib/addons/lights/RectAreaLightTexturesLib.js","fonts/fonts.css","app.js","fonts/IBMPlexMono-400.woff2","fonts/IBMPlexMono-500.woff2","fonts/IBMPlexSans-400.woff2"],"apotheker.html":["apotheker.html","lib/three.module.js","lib/addons/controls/OrbitControls.js","lib/addons/environments/RoomEnvironment.js","lib/addons/geometries/RoundedBoxGeometry.js","lib/addons/renderers/CSS2DRenderer.js","fonts/fonts.css","app.js","fonts/IBMPlexMono-400.woff2","fonts/IBMPlexMono-500.woff2","fonts/IBMPlexSans-400.woff2"],"spiegel.html":["spiegel.html","lib/three.module.js","lib/addons/controls/OrbitControls.js","lib/addons/environments/RoomEnvironment.js","lib/addons/geometries/RoundedBoxGeometry.js","lib/addons/lights/RectAreaLightUniformsLib.js","lib/addons/renderers/CSS2DRenderer.js","lib/addons/lights/RectAreaLightTexturesLib.js","fonts/fonts.css","app.js","fonts/IBMPlexMono-400.woff2","fonts/IBMPlexMono-500.woff2","fonts/IBMPlexSans-400.woff2"]};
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
