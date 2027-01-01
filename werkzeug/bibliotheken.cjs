// Einmalig bzw. bei neuer three-Version: Three.js und die Schriften in den Modellordner holen,
// damit die Modelle ohne Internet laufen. Aufruf im Repository-Ordner:
//   node werkzeug/bibliotheken.cjs <ordner>
// Die Zusatzmodule werden aus den Modellseiten gelesen (import … from 'three/addons/…')
// und samt ihren eigenen Abhängigkeiten geladen.
const fs = require('fs'), path = require('path');
const VER = '0.170.0';
const CDN = `https://cdn.jsdelivr.net/npm/three@${VER}/`;
const O = process.argv[2]; if (!O) throw new Error('Ordner fehlt');
const LIB = path.join(O, 'lib'), FONTS = path.join(O, 'fonts');

async function get(url, bin) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' } });
  if (!r.ok) throw new Error(r.status + ' ' + url);
  return bin ? Buffer.from(await r.arrayBuffer()) : r.text();
}
function save(f, data) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }

(async () => {
  // 1) three.module.js
  const core = await get(CDN + 'build/three.module.js');
  save(path.join(LIB, 'three.module.js'), core);
  if (/from\s+['"]\.\//.test(core)) throw new Error('three.module.js hat eigene Abhängigkeiten – Skript erweitern');
  // 2) Zusatzmodule aus allen Modellseiten
  const want = new Set();
  for (const f of fs.readdirSync(O).filter(f => f.endsWith('.html'))) {
    const h = fs.readFileSync(path.join(O, f), 'utf8');
    for (const m of h.matchAll(/from\s+['"]three\/addons\/([^'"]+)['"]/g)) want.add(m[1]);
  }
  const done = new Set();
  const queue = [...want];
  while (queue.length) {
    const rel = queue.shift(); if (done.has(rel)) continue; done.add(rel);
    const src = await get(CDN + 'examples/jsm/' + rel);
    save(path.join(LIB, 'addons', rel), src);
    for (const m of src.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])));
    }
  }
  console.log('three', VER, '+', done.size, 'Zusatzmodule:', [...done].join(', '));
  // 3) Schriften (IBM Plex, nur Zeichensatz „latin“ – enthält ä ö ü ß € – und …)
  const css = await get('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap');
  const blocks = css.split(/(?=\/\* )/).filter(b => /^\/\* latin \*\//.test(b));
  let out = '', n = 0; const seen = new Map();   // gleiche Datei (variable Schrift) nur einmal speichern
  for (const b of blocks) {
    const fam = /font-family: '([^']+)'/.exec(b)[1].replace(/\s+/g, '');
    const wt = /font-weight: (\d+)/.exec(b)[1];
    const url = /url\((https:[^)]+\.woff2)\)/.exec(b)[1];
    if (!seen.has(url)) { const name = `${fam}-${wt}.woff2`; save(path.join(FONTS, name), await get(url, true)); seen.set(url, name); }
    n++;
    out += b.replace(url, seen.get(url));
  }
  if (n !== 5) throw new Error('erwartet 5 Schriftschnitte, gefunden ' + n);
  for (const f of fs.readdirSync(FONTS)) if (f.endsWith('.woff2') && ![...seen.values()].includes(f)) fs.unlinkSync(path.join(FONTS, f));
  save(path.join(FONTS, 'fonts.css'), out);
  console.log('Schriften:', n);
})().catch(e => { console.error(e.message); process.exit(1); });
