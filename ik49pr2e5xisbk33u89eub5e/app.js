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
})();
